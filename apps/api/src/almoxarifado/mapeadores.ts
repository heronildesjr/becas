import {
  caminhoDoLocal,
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
