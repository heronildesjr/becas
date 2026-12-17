import {
  caminhoDoLocal,
  type Lote,
  type LoteResumo,
  type Rastreio,
  type VarianteDoEstoque,
  nivel,
  rotuloCaminho,
  type Fornecedor,
  type Local,
  type NoLocal,
} from '@becas/shared'
import type { Prisma } from '../generated/prisma/client'

/** Cliente do Prisma ou o de dentro de uma transação. */
export type Db = Prisma.TransactionClient

export const SELECAO_LOCAL = {
  id: true,
  paiId: true,
  nome: true,
  nomeChave: true,
  tipo: true,
  ativo: true,
  criadoEm: true,
} as const satisfies Prisma.LocalSelect

export type LinhaLocal = Prisma.LocalGetPayload<{ select: typeof SELECAO_LOCAL }>

/** Mapa id -> nó, para as funções da árvore do shared. */
export function mapaDeNos(locais: readonly LinhaLocal[]): Map<string, NoLocal> {
  return new Map(locais.map((l) => [l.id, { id: l.id, paiId: l.paiId, nome: l.nome }]))
}

/** Ativo de verdade: o local e todos os ancestrais estão ativos. */
export function ativoEfetivo(id: string, porId: ReadonlyMap<string, LinhaLocal>): boolean {
  const vistos = new Set<string>()
  let atual = porId.get(id)
  while (atual !== undefined && !vistos.has(atual.id)) {
    if (!atual.ativo) return false
    vistos.add(atual.id)
    atual = atual.paiId === null ? undefined : porId.get(atual.paiId)
  }
  return true
}

/** Local no formato da API, com caminho e nível. As contagens são as do próprio local. */
export function localParaApi(
  linha: LinhaLocal,
  porId: ReadonlyMap<string, LinhaLocal>,
  nos: ReadonlyMap<string, NoLocal>,
  contagens: { unidades: Map<string, number>; pecas: Map<string, number> },
): Local {
  return {
    id: linha.id,
    paiId: linha.paiId,
    nome: linha.nome,
    tipo: linha.tipo,
    ativo: linha.ativo,
    ativoEfetivo: ativoEfetivo(linha.id, porId),
    caminho: caminhoDoLocal(linha.id, nos),
    nivel: nivel(linha.id, nos),
    unidades: contagens.unidades.get(linha.id) ?? 0,
    pecas: contagens.pecas.get(linha.id) ?? 0,
    criadoEm: linha.criadoEm.toISOString(),
  }
}

/** "Sala do acervo > Arara A" de cada local. */
export function rotulosDosLocais(locais: readonly LinhaLocal[]): Map<string, string> {
  const nos = mapaDeNos(locais)
  return new Map(locais.map((l) => [l.id, rotuloCaminho(caminhoDoLocal(l.id, nos))]))
}

export const SELECAO_FORNECEDOR = {
  id: true,
  nome: true,
  contato: true,
  ativo: true,
  criadoEm: true,
  _count: { select: { lotes: true } },
} as const satisfies Prisma.FornecedorSelect

export type LinhaFornecedor = Prisma.FornecedorGetPayload<{ select: typeof SELECAO_FORNECEDOR }>

export function fornecedorParaApi(linha: LinhaFornecedor): Fornecedor {
  return {
    id: linha.id,
    nome: linha.nome,
    contato: linha.contato,
    ativo: linha.ativo,
    totalLotes: linha._count.lotes,
    criadoEm: linha.criadoEm.toISOString(),
  }
}

export const SELECAO_VARIANTE_DO_ESTOQUE = {
  id: true,
  cor: true,
  tamanho: { select: { id: true, rotulo: true } },
  modelo: {
    select: {
      id: true,
      nome: true,
      tipoPeca: { select: { id: true, nome: true, rastreio: true } },
    },
  },
} as const satisfies Prisma.VarianteSelect

export type LinhaVarianteDoEstoque = Prisma.VarianteGetPayload<{
  select: typeof SELECAO_VARIANTE_DO_ESTOQUE
}>

/** Variante com o rótulo de leitura ("Beca tradicional M Preta") e os pais já resolvidos. */
export function varianteDoEstoque(linha: LinhaVarianteDoEstoque): VarianteDoEstoque {
  return {
    id: linha.id,
    cor: linha.cor,
    rotulo: `${linha.modelo.nome} ${linha.tamanho.rotulo} ${linha.cor}`,
    modelo: { id: linha.modelo.id, nome: linha.modelo.nome },
    tipoPeca: { id: linha.modelo.tipoPeca.id, nome: linha.modelo.tipoPeca.nome },
    tamanho: { id: linha.tamanho.id, rotulo: linha.tamanho.rotulo },
  }
}

export const SELECAO_LOTE = {
  id: true,
  numero: true,
  tipo: true,
  data: true,
  obs: true,
  importacaoHash: true,
  criadoEm: true,
  fornecedor: { select: { id: true, nome: true } },
  criadoPor: { select: { id: true, nome: true } },
  itens: {
    orderBy: { ordem: 'asc' },
    select: {
      id: true,
      ordem: true,
      condicao: true,
      localId: true,
      qtd: true,
      custoUnit: true,
      variante: { select: SELECAO_VARIANTE_DO_ESTOQUE },
    },
  },
} as const satisfies Prisma.LoteEntradaSelect

export type LinhaLote = Prisma.LoteEntradaGetPayload<{ select: typeof SELECAO_LOTE }>

const dataCurta = (data: Date): string => data.toISOString().slice(0, 10)

function resumoDoLote(linha: LinhaLote): LoteResumo {
  const rastreio = (item: LinhaLote['itens'][number]): Rastreio =>
    item.variante.modelo.tipoPeca.rastreio
  const comCusto = linha.itens.filter((i) => i.custoUnit !== null)
  return {
    id: linha.id,
    numero: linha.numero,
    tipo: linha.tipo,
    data: dataCurta(linha.data),
    fornecedor: linha.fornecedor,
    obs: linha.obs,
    importado: linha.importacaoHash !== null,
    totalItens: linha.itens.length,
    totalPecas: linha.itens.reduce((soma, i) => soma + i.qtd, 0),
    totalUnidades: linha.itens
      .filter((i) => rastreio(i) === 'UNITARIO')
      .reduce((soma, i) => soma + i.qtd, 0),
    custoTotal:
      comCusto.length === 0
        ? null
        : comCusto.reduce((soma, i) => soma + i.qtd * (i.custoUnit ?? 0), 0),
    criadoPor: linha.criadoPor,
    criadoEm: linha.criadoEm.toISOString(),
  }
}

export function loteResumoParaApi(linha: LinhaLote): LoteResumo {
  return resumoDoLote(linha)
}

/** Lote com os itens, o rótulo da variante e o caminho de cada local. */
export function loteParaApi(linha: LinhaLote, rotulos: ReadonlyMap<string, string>): Lote {
  return {
    ...resumoDoLote(linha),
    itens: linha.itens.map((item) => ({
      id: item.id,
      ordem: item.ordem,
      variante: varianteDoEstoque(item.variante),
      rastreio: item.variante.modelo.tipoPeca.rastreio,
      condicao: item.condicao,
      local: { id: item.localId, caminho: rotulos.get(item.localId) ?? '' },
      qtd: item.qtd,
      custoUnit: item.custoUnit,
    })),
  }
}
