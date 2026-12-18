import { Injectable } from '@nestjs/common'
import {
  ROTULO_CONDICAO,
  ROTULO_STATUS,
  chaveTexto,
  gerarCsv,
  type ColunaExportacaoCsv,
  descendentes,
  limiarPendente,
  normalizarCodigo,
  separarCodigosDaConsulta,
  type ListarUnidadesQuery,
  type PapelEquipe,
  type Paginado,
  type Unidade,
  type UnidadeResumo,
} from '@becas/shared'
import { exigirDentroDoTeto } from '../comum/csv'
import { naoEncontrado } from '../comum/erro-api'
import { montarPaginado, saltar } from '../comum/paginacao'
import type { Prisma } from '../generated/prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import {
  SELECAO_LOCAL,
  SELECAO_VARIANTE_DO_ESTOQUE,
  mapaDeNos,
  rotulosDosLocais,
  varianteDoEstoque,
} from './mapeadores'
import { aceitaReavaliacao, filtroPendenteDeReavaliacao } from './reavaliacao'

const SELECAO_UNIDADE = {
  id: true,
  codigo: true,
  condicao: true,
  status: true,
  usos: true,
  usosNaUltimaAvaliacao: true,
  localId: true,
  custo: true,
  adquiridaEm: true,
  atualizadoEm: true,
  variante: {
    select: {
      ...SELECAO_VARIANTE_DO_ESTOQUE,
      modelo: {
        select: {
          id: true,
          nome: true,
          tipoPeca: { select: { id: true, nome: true, rastreio: true, limiaresReavaliacao: true } },
        },
      },
    },
  },
  loteItem: { select: { lote: { select: { id: true, numero: true, tipo: true, data: true } } } },
} as const satisfies Prisma.UnidadeSelect

type LinhaUnidadeCompleta = Prisma.UnidadeGetPayload<{ select: typeof SELECAO_UNIDADE }>

const dataCurta = (data: Date): string => data.toISOString().slice(0, 10)

@Injectable()
export class UnidadesService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(query: ListarUnidadesQuery): Promise<Paginado<UnidadeResumo>> {
    const { where, locais, apenasPendentes } = await this.filtroDaLista(query)
    const [total, linhas] = await Promise.all([
      this.prisma.unidade.count({ where }),
      this.prisma.unidade.findMany({
        where,
        select: SELECAO_UNIDADE,
        orderBy: this.ordenacao(query, apenasPendentes),
        skip: saltar(query),
        take: query.pageSize,
      }),
    ])
    const rotulos = rotulosDosLocais(locais)
    return montarPaginado(
      query,
      total,
      linhas.map((l) => this.resumo(l, rotulos)),
    )
  }

  /**
   * CSV das unidades com os filtros e a ordem da lista, sem paginação, até 20 000 linhas (409 em
   * `q` acima disso). Custo e lote só para quem lê custo (D-060): para o atendente as colunas nem
   * existem.
   */
  async exportar(query: ListarUnidadesQuery, comCusto: boolean): Promise<string> {
    const { where, locais, apenasPendentes } = await this.filtroDaLista(query)
    exigirDentroDoTeto(await this.prisma.unidade.count({ where }))
    const linhas = await this.prisma.unidade.findMany({
      where,
      select: SELECAO_UNIDADE,
      orderBy: this.ordenacao(query, apenasPendentes),
    })
    const rotulos = rotulosDosLocais(locais)
    const colunas: ColunaExportacaoCsv[] = [
      { titulo: 'Código', tipo: 'texto' },
      { titulo: 'Tipo de peça', tipo: 'texto' },
      { titulo: 'Modelo', tipo: 'texto' },
      { titulo: 'Tamanho', tipo: 'texto' },
      { titulo: 'Cor', tipo: 'texto' },
      { titulo: 'Condição', tipo: 'texto' },
      { titulo: 'Status', tipo: 'texto' },
      { titulo: 'Local', tipo: 'texto' },
      { titulo: 'Usos', tipo: 'inteiro' },
      { titulo: 'Adquirida em', tipo: 'data' },
      ...(comCusto
        ? ([
            { titulo: 'Custo (R$)', tipo: 'centavos' },
            { titulo: 'Lote', tipo: 'inteiro' },
          ] as const)
        : []),
    ]
    return gerarCsv(
      colunas,
      linhas.map((l) => [
        l.codigo,
        l.variante.modelo.tipoPeca.nome,
        l.variante.modelo.nome,
        l.variante.tamanho.rotulo,
        l.variante.cor,
        ROTULO_CONDICAO[l.condicao],
        ROTULO_STATUS[l.status],
        l.localId === null ? '' : (rotulos.get(l.localId) ?? ''),
        l.usos,
        dataCurta(l.adquiridaEm),
        ...(comCusto ? [l.custo, l.loteItem?.lote.numero ?? null] : []),
      ]),
    )
  }

  /** O `where` da lista (e da exportação), a partir dos filtros da query. */
  private async filtroDaLista(query: ListarUnidadesQuery) {
    const locais = await this.prisma.local.findMany({ select: SELECAO_LOCAL })
    const apenasPendentes = query.reavaliacao === true
    const busca = query.q.trim()
    const codigos = query.codigos === undefined ? [] : separarCodigosDaConsulta(query.codigos)

    const e: Prisma.UnidadeWhereInput[] = []
    // sem status pedido, o acervo vivo: as baixadas só aparecem quando se pede por elas
    e.push({ status: query.status ?? { not: 'BAIXADA' } })
    if (query.condicao !== undefined) e.push({ condicao: query.condicao })
    if (query.localId !== undefined) {
      e.push({ localId: { in: descendentes(query.localId, [...mapaDeNos(locais).values()]) } })
    }
    if (query.loteId !== undefined) e.push({ loteItem: { loteId: query.loteId } })
    if (query.tipoPecaId !== undefined) {
      e.push({ variante: { modelo: { tipoPecaId: query.tipoPecaId } } })
    }
    if (query.modeloId !== undefined) e.push({ variante: { modeloId: query.modeloId } })
    if (query.tamanhoId !== undefined) e.push({ variante: { tamanhoId: query.tamanhoId } })
    if (query.cor !== undefined && query.cor.trim() !== '') {
      e.push({ variante: { corChave: chaveTexto(query.cor) } })
    }
    if (codigos.length > 0) e.push({ codigo: { in: codigos } })
    if (busca !== '') {
      e.push({
        OR: [
          { codigo: { contains: normalizarCodigo(busca) } },
          { variante: { modelo: { nomeChave: { contains: chaveTexto(busca) } } } },
          { variante: { corChave: { contains: chaveTexto(busca) } } },
        ],
      })
    }
    if (apenasPendentes) e.push(await filtroPendenteDeReavaliacao(this.prisma))
    const where: Prisma.UnidadeWhereInput = { AND: e }
    return { where, locais, apenasPendentes }
  }

  async porCodigo(texto: string): Promise<UnidadeResumo> {
    const codigo = normalizarCodigo(texto)
    const linha = await this.prisma.unidade.findUnique({
      where: { codigo },
      select: SELECAO_UNIDADE,
    })
    if (!linha) throw naoEncontrado('Unidade não encontrada')
    return this.resumo(linha, await this.rotulos())
  }

  async buscar(id: string, papel: PapelEquipe): Promise<Unidade> {
    const linha = await this.prisma.unidade.findUnique({ where: { id }, select: SELECAO_UNIDADE })
    if (!linha) throw naoEncontrado('Unidade não encontrada')
    const [totalMovimentos, totalFotos, rotulos] = await Promise.all([
      this.prisma.movimento.count({ where: { unidadeId: id } }),
      this.prisma.movimentoFoto.count({ where: { movimento: { unidadeId: id } } }),
      this.rotulos(),
    ])
    const base: Unidade = {
      ...this.resumo(linha, rotulos),
      usosNaUltimaAvaliacao: linha.usosNaUltimaAvaliacao,
      limiaresReavaliacao: linha.variante.modelo.tipoPeca.limiaresReavaliacao,
      totalMovimentos,
      totalFotos,
    }
    // custo e lote de origem são de quem gerencia entradas
    if (papel === 'ATENDENTE') return base
    const lote = linha.loteItem?.lote ?? null
    return {
      ...base,
      custo: linha.custo,
      lote:
        lote === null
          ? null
          : { id: lote.id, numero: lote.numero, tipo: lote.tipo, data: dataCurta(lote.data) },
    }
  }

  private async rotulos(): Promise<Map<string, string>> {
    return rotulosDosLocais(await this.prisma.local.findMany({ select: SELECAO_LOCAL }))
  }

  private ordenacao(
    query: ListarUnidadesQuery,
    pendentes: boolean,
  ): Prisma.UnidadeOrderByWithRelationInput[] {
    const ordem = query.order
    const desempate = { id: 'asc' } as const
    // na fila de reavaliação, quem passou mais do limite vem primeiro
    if (query.sort === undefined) {
      return pendentes ? [{ usos: 'desc' }, { codigo: 'asc' }] : [{ codigo: 'asc' }]
    }
    switch (query.sort) {
      case 'modelo':
        return [{ variante: { modelo: { nomeChave: ordem } } }, { codigo: 'asc' }, desempate]
      case 'codigo':
      case 'condicao':
      case 'status':
      case 'usos':
      case 'adquiridaEm':
      case 'atualizadoEm':
        return [{ [query.sort]: ordem }, { codigo: 'asc' }]
    }
  }

  private resumo(linha: LinhaUnidadeCompleta, rotulos: ReadonlyMap<string, string>): UnidadeResumo {
    const limiar = limiarPendente(
      linha.usos,
      linha.usosNaUltimaAvaliacao,
      linha.variante.modelo.tipoPeca.limiaresReavaliacao,
    )
    return {
      id: linha.id,
      codigo: linha.codigo,
      condicao: linha.condicao,
      status: linha.status,
      usos: linha.usos,
      local:
        linha.localId === null
          ? null
          : { id: linha.localId, caminho: rotulos.get(linha.localId) ?? '' },
      variante: varianteDoEstoque(linha.variante),
      reavaliacao: { pendente: limiar !== null && aceitaReavaliacao(linha.status), limiar },
      adquiridaEm: dataCurta(linha.adquiridaEm),
      atualizadoEm: linha.atualizadoEm.toISOString(),
    }
  }
}
