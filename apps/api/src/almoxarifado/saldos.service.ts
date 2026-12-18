import { Injectable } from '@nestjs/common'
import {
  CONDICOES,
  ROTULO_CONDICAO,
  ROTULO_STATUS,
  chaveTexto,
  gerarCsv,
  descendentes,
  type Condicao,
  type ListarSaldosQuery,
  type Paginado,
  type SaldoDaVariante,
  type SaldoDetalhe,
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
  type LinhaVarianteDoEstoque,
  rotulosDosLocais,
  varianteDoEstoque,
} from './mapeadores'

const FORA = ['EM_USO', 'HIGIENIZACAO', 'MANUTENCAO'] as const

function zerosPorCondicao(): Record<Condicao, number> {
  return Object.fromEntries(CONDICOES.map((c) => [c, 0])) as Record<Condicao, number>
}

/** Consultas de peças por quantidade. Só leitura: quem escreve é o motor. */
@Injectable()
export class SaldosService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(query: ListarSaldosQuery): Promise<Paginado<SaldoDaVariante>> {
    const { where, orderBy, ramo } = await this.filtroDaLista(query)
    const [total, variantes] = await Promise.all([
      this.prisma.variante.count({ where }),
      this.prisma.variante.findMany({
        where,
        select: SELECAO_VARIANTE_DO_ESTOQUE,
        orderBy,
        skip: saltar(query),
        take: query.pageSize,
      }),
    ])
    return montarPaginado(query, total, await this.linhasDaLista(variantes, ramo))
  }

  /**
   * CSV dos saldos com os filtros e a ordem da lista, sem paginação: uma linha por variante, com
   * as peças por condição no almoxarifado e as que estão fora. Até 20 000 linhas (409 em `q`).
   */
  async exportar(query: ListarSaldosQuery): Promise<string> {
    const { where, orderBy, ramo } = await this.filtroDaLista(query)
    exigirDentroDoTeto(await this.prisma.variante.count({ where }))
    const variantes = await this.prisma.variante.findMany({
      where,
      select: SELECAO_VARIANTE_DO_ESTOQUE,
      orderBy,
    })
    const linhas = await this.linhasDaLista(variantes, ramo)
    return gerarCsv(
      [
        { titulo: 'Tipo de peça', tipo: 'texto' },
        { titulo: 'Modelo', tipo: 'texto' },
        { titulo: 'Tamanho', tipo: 'texto' },
        { titulo: 'Cor', tipo: 'texto' },
        { titulo: 'Em estoque', tipo: 'inteiro' },
        ...CONDICOES.map((c) => ({ titulo: ROTULO_CONDICAO[c], tipo: 'inteiro' as const })),
        ...FORA.map((f) => ({ titulo: ROTULO_STATUS[f], tipo: 'inteiro' as const })),
        { titulo: 'Qtd. de locais', tipo: 'inteiro' },
      ],
      linhas.map((l) => [
        l.variante.tipoPeca.nome,
        l.variante.modelo.nome,
        l.variante.tamanho.rotulo,
        l.variante.cor,
        l.emEstoque,
        ...CONDICOES.map((c) => l.porCondicao[c]),
        ...FORA.map((f) => l.fora[f]),
        l.locais,
      ]),
    )
  }

  /** O `where` e a ordem da lista (e da exportação); `ramo` são os locais do filtro de local. */
  private async filtroDaLista(query: ListarSaldosQuery) {
    // variante inativa com peça ainda no estoque continua na lista: some só quando zera
    const e: Prisma.VarianteWhereInput[] = [
      { modelo: { tipoPeca: { rastreio: 'QUANTIDADE' } } },
      {
        OR: [
          { ativo: true, modelo: { ativo: true, tipoPeca: { ativo: true } } },
          { saldos: { some: { qtd: { gt: 0 } } } },
          { saldosFora: { some: { qtd: { gt: 0 } } } },
        ],
      },
    ]
    if (query.tipoPecaId !== undefined) e.push({ modelo: { tipoPecaId: query.tipoPecaId } })
    if (query.modeloId !== undefined) e.push({ modeloId: query.modeloId })
    const busca = chaveTexto(query.q)
    if (busca !== '') {
      e.push({
        OR: [
          { modelo: { nomeChave: { contains: busca } } },
          { corChave: { contains: busca } },
          { modelo: { tipoPeca: { nomeChave: { contains: busca } } } },
        ],
      })
    }
    let ramo: string[] | null = null
    if (query.localId !== undefined) {
      const locais = await this.prisma.local.findMany({ select: SELECAO_LOCAL })
      ramo = descendentes(query.localId, [...mapaDeNos(locais).values()])
      e.push({ saldos: { some: { localId: { in: ramo }, qtd: { gt: 0 } } } })
    }
    if (query.comSaldo === true) {
      e.push({
        OR: [
          { saldos: { some: { qtd: { gt: 0 } } } },
          { saldosFora: { some: { qtd: { gt: 0 } } } },
        ],
      })
    }
    const where: Prisma.VarianteWhereInput = { AND: e }
    const ordem = query.order
    const orderBy: Prisma.VarianteOrderByWithRelationInput[] =
      query.sort === 'tamanho'
        ? [
            { tamanho: { ordem } },
            { modelo: { nomeChave: 'asc' } },
            { corChave: 'asc' },
            { id: 'asc' },
          ]
        : query.sort === 'cor'
          ? [
              { corChave: ordem },
              { modelo: { nomeChave: 'asc' } },
              { tamanho: { ordem: 'asc' } },
              { id: 'asc' },
            ]
          : [
              { modelo: { nomeChave: ordem } },
              { tamanho: { ordem: 'asc' } },
              { corChave: 'asc' },
              { id: 'asc' },
            ]
    return { where, orderBy, ramo }
  }

  /** Peças por condição, fora e número de locais de cada variante da página. */
  private async linhasDaLista(
    variantes: LinhaVarianteDoEstoque[],
    ramo: string[] | null,
  ): Promise<SaldoDaVariante[]> {
    const ids = variantes.map((v) => v.id)
    // com filtro de local, as contas por condição e por local olham só o ramo escolhido
    const noRamo: Prisma.SaldoWhereInput = ramo === null ? {} : { localId: { in: ramo } }
    const [emEstoque, fora, locais] = await Promise.all([
      this.prisma.saldo.groupBy({
        by: ['varianteId', 'condicao'],
        where: { varianteId: { in: ids }, qtd: { gt: 0 }, ...noRamo },
        _sum: { qtd: true },
        _count: { _all: true },
      }),
      this.prisma.saldoFora.groupBy({
        by: ['varianteId', 'status'],
        where: { varianteId: { in: ids }, qtd: { gt: 0 } },
        _sum: { qtd: true },
      }),
      this.prisma.saldo.groupBy({
        by: ['varianteId', 'localId'],
        where: { varianteId: { in: ids }, qtd: { gt: 0 }, ...noRamo },
      }),
    ])
    const linhas = variantes.map((v): SaldoDaVariante => {
      const porCondicao = zerosPorCondicao()
      for (const s of emEstoque) {
        if (s.varianteId === v.id) porCondicao[s.condicao] += s._sum.qtd ?? 0
      }
      const foraDaVariante = { EM_USO: 0, HIGIENIZACAO: 0, MANUTENCAO: 0 }
      for (const s of fora) {
        if (s.varianteId !== v.id) continue
        const chave = FORA.find((f) => f === s.status)
        if (chave !== undefined) foraDaVariante[chave] += s._sum.qtd ?? 0
      }
      return {
        variante: varianteDoEstoque(v),
        emEstoque: Object.values(porCondicao).reduce((soma, n) => soma + n, 0),
        porCondicao,
        fora: foraDaVariante,
        locais: locais.filter((l) => l.varianteId === v.id).length,
      }
    })
    return linhas
  }

  /** Onde estão as peças de uma variante por quantidade (404 se não existe ou é por unidade). */
  async detalhar(varianteId: string): Promise<SaldoDetalhe> {
    const variante = await this.varianteDeQuantidade(varianteId)
    const [saldos, fora, locais] = await Promise.all([
      this.prisma.saldo.findMany({
        where: { varianteId, qtd: { gt: 0 } },
        select: { condicao: true, localId: true, qtd: true },
      }),
      this.prisma.saldoFora.findMany({
        where: { varianteId, qtd: { gt: 0 } },
        select: { condicao: true, status: true, qtd: true },
      }),
      this.prisma.local.findMany({ select: SELECAO_LOCAL }),
    ])
    const rotulos = rotulosDosLocais(locais)
    const indice = (c: Condicao) => CONDICOES.indexOf(c)
    return {
      variante: varianteDoEstoque(variante),
      emEstoque: saldos
        .map((s) => ({
          condicao: s.condicao,
          local: { id: s.localId, caminho: rotulos.get(s.localId) ?? '' },
          qtd: s.qtd,
        }))
        .sort(
          (a, b) =>
            indice(a.condicao) - indice(b.condicao) ||
            a.local.caminho.localeCompare(b.local.caminho),
        ),
      fora: fora
        .map((s) => ({ condicao: s.condicao, status: s.status, qtd: s.qtd }))
        .sort(
          (a, b) =>
            FORA.findIndex((f) => f === a.status) - FORA.findIndex((f) => f === b.status) ||
            indice(a.condicao) - indice(b.condicao),
        ),
    }
  }

  /** Existência e rastreio da variante, para as rotas de saldo e de movimentos dela. */
  async varianteDeQuantidade(varianteId: string) {
    const variante = await this.prisma.variante.findUnique({
      where: { id: varianteId },
      select: SELECAO_VARIANTE_DO_ESTOQUE,
    })
    if (!variante || variante.modelo.tipoPeca.rastreio !== 'QUANTIDADE') {
      throw naoEncontrado('Variante por quantidade não encontrada')
    }
    return variante
  }
}
