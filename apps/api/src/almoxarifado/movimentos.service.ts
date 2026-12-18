import { Injectable } from '@nestjs/common'
import type { ListarMovimentosQuery, Movimento, Paginado, PapelEquipe } from '@becas/shared'
import { naoEncontrado } from '../comum/erro-api'
import { montarPaginado, saltar } from '../comum/paginacao'
import type { Prisma } from '../generated/prisma/client'
import { ArquivosService } from '../arquivos/arquivos.service'
import { PrismaService } from '../prisma/prisma.service'
import { SELECAO_LOCAL, rotulosDosLocais, type Db, type LinhaVarianteDoEstoque } from './mapeadores'

const SELECAO_MOVIMENTO = {
  id: true,
  seq: true,
  operacaoId: true,
  tipo: true,
  em: true,
  qtd: true,
  condicaoDe: true,
  condicaoPara: true,
  statusDe: true,
  statusPara: true,
  localDeId: true,
  localParaId: true,
  motivo: true,
  motivoBaixa: true,
  origemRef: true,
  usuario: { select: { id: true, nome: true } },
  unidade: { select: { id: true, codigo: true } },
  variante: {
    select: {
      id: true,
      cor: true,
      tamanho: { select: { rotulo: true } },
      modelo: { select: { nome: true } },
    },
  },
  loteItem: { select: { lote: { select: { id: true, numero: true } } } },
  fotos: { orderBy: { ordem: 'asc' }, select: { arquivoId: true } },
} as const satisfies Prisma.MovimentoSelect

type LinhaMovimento = Prisma.MovimentoGetPayload<{ select: typeof SELECAO_MOVIMENTO }>

type VarianteCurta = Pick<LinhaVarianteDoEstoque, 'cor'> & {
  tamanho: { rotulo: string }
  modelo: { nome: string }
}
const rotuloDaVariante = (v: VarianteCurta): string =>
  `${v.modelo.nome} ${v.tamanho.rotulo} ${v.cor}`

/** Consultas do livro de movimentos. Só leitura. */
@Injectable()
export class MovimentosConsultaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly arquivos: ArquivosService,
  ) {}

  async listar(query: ListarMovimentosQuery): Promise<Paginado<Movimento>> {
    const where: Prisma.MovimentoWhereInput = {
      ...(query.tipo === undefined ? {} : { tipo: query.tipo }),
      ...(query.unidadeId === undefined ? {} : { unidadeId: query.unidadeId }),
      ...(query.varianteId === undefined ? {} : { varianteId: query.varianteId }),
      ...(query.operacaoId === undefined ? {} : { operacaoId: query.operacaoId }),
      ...(query.comFotos === undefined
        ? {}
        : query.comFotos
          ? { fotos: { some: {} } }
          : { fotos: { none: {} } }),
    }
    return this.paginar(this.prisma, where, query, false)
  }

  /** Linha do tempo de uma unidade (404 se ela não existe). */
  async daUnidade(
    unidadeId: string,
    query: ListarMovimentosQuery,
    papel: PapelEquipe,
  ): Promise<Paginado<Movimento>> {
    const existe = await this.prisma.unidade.findUnique({
      where: { id: unidadeId },
      select: { id: true },
    })
    if (!existe) throw naoEncontrado('Unidade não encontrada')
    return this.paginar(
      this.prisma,
      { unidadeId, ...this.filtroDeFotos(query) },
      query,
      papel === 'ATENDENTE',
    )
  }

  /** Movimentos de uma variante de peça por quantidade (a existência é conferida por quem chama). */
  daVariante(
    varianteId: string,
    query: ListarMovimentosQuery,
    papel: PapelEquipe,
  ): Promise<Paginado<Movimento>> {
    return this.paginar(
      this.prisma,
      { varianteId, ...this.filtroDeFotos(query) },
      query,
      papel === 'ATENDENTE',
    )
  }

  private filtroDeFotos(query: ListarMovimentosQuery): Prisma.MovimentoWhereInput {
    if (query.comFotos === undefined) return {}
    return query.comFotos ? { fotos: { some: {} } } : { fotos: { none: {} } }
  }

  private async paginar(
    db: Db,
    where: Prisma.MovimentoWhereInput,
    query: ListarMovimentosQuery,
    ocultarLote: boolean,
  ): Promise<Paginado<Movimento>> {
    const [total, linhas, locais] = await Promise.all([
      db.movimento.count({ where }),
      db.movimento.findMany({
        where,
        select: SELECAO_MOVIMENTO,
        orderBy: [{ em: query.order }, { seq: query.order }],
        skip: saltar(query),
        take: query.pageSize,
      }),
      db.local.findMany({ select: SELECAO_LOCAL }),
    ])
    const rotulos = rotulosDosLocais(locais)
    return montarPaginado(
      query,
      total,
      linhas.map((l) => this.paraApi(l, rotulos, ocultarLote)),
    )
  }

  private paraApi(
    linha: LinhaMovimento,
    rotulos: ReadonlyMap<string, string>,
    ocultarLote: boolean,
  ): Movimento {
    const local = (id: string | null) =>
      id === null ? null : { id, caminho: rotulos.get(id) ?? '' }
    return {
      id: linha.id,
      operacaoId: linha.operacaoId,
      tipo: linha.tipo,
      em: linha.em.toISOString(),
      usuario: linha.usuario,
      unidade: linha.unidade,
      variante: { id: linha.variante.id, rotulo: rotuloDaVariante(linha.variante) },
      qtd: linha.qtd,
      condicaoDe: linha.condicaoDe,
      condicaoPara: linha.condicaoPara,
      statusDe: linha.statusDe,
      statusPara: linha.statusPara,
      localDe: local(linha.localDeId),
      localPara: local(linha.localParaId),
      motivo: linha.motivo,
      motivoBaixa: linha.motivoBaixa,
      origemRef: linha.origemRef,
      // a origem da compra não é do atendente, igual à ficha da unidade
      lote: ocultarLote ? null : (linha.loteItem?.lote ?? null),
      fotos: linha.fotos.map((f) => ({ id: f.arquivoId, url: this.arquivos.urlDe(f.arquivoId) })),
    }
  }
}
