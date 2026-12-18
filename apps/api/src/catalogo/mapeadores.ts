import {
  condicaoMinimaSchema,
  type Grade,
  type Kit,
  type Modelo,
  type TipoPeca,
  type Variante,
} from '@becas/shared'
import type { Prisma } from '../generated/prisma/client'

/** Cliente do Prisma ou o de dentro de uma transação. */
export type Db = Prisma.TransactionClient

// Seleções explícitas: nenhuma coluna de chave ou de controle sai da API.
export const SELECAO_GRADE = {
  id: true,
  nome: true,
  ativo: true,
  criadoEm: true,
  tamanhos: {
    select: { id: true, rotulo: true, ordem: true, medidaMin: true, medidaMax: true },
    orderBy: [{ ordem: 'asc' }, { id: 'asc' }],
  },
  _count: { select: { tipos: true } },
} as const satisfies Prisma.GradeSelect

export type LinhaGrade = Prisma.GradeGetPayload<{ select: typeof SELECAO_GRADE }>

/** Quantas variantes cada tamanho tem (uma consulta só, sem N+1). */
export async function contarVariantesPorTamanho(
  db: Db,
  tamanhoIds: string[],
): Promise<Map<string, number>> {
  if (tamanhoIds.length === 0) return new Map()
  const grupos = await db.variante.groupBy({
    by: ['tamanhoId'],
    where: { tamanhoId: { in: tamanhoIds } },
    _count: { _all: true },
  })
  return new Map(grupos.map((g) => [g.tamanhoId, g._count._all]))
}

export function gradeParaApi(linha: LinhaGrade, variantes: Map<string, number>): Grade {
  return {
    id: linha.id,
    nome: linha.nome,
    ativo: linha.ativo,
    tamanhos: linha.tamanhos.map((t) => ({ ...t, totalVariantes: variantes.get(t.id) ?? 0 })),
    totalTipos: linha._count.tipos,
    criadoEm: linha.criadoEm.toISOString(),
  }
}

export const SELECAO_TIPO = {
  id: true,
  nome: true,
  rastreio: true,
  gradeId: true,
  grade: { select: { id: true, nome: true, ativo: true } },
  condicaoMinLocacao: true,
  limiaresReavaliacao: true,
  prepDias: true,
  higienizacaoDias: true,
  ativo: true,
  criadoEm: true,
  _count: { select: { modelos: true } },
} as const satisfies Prisma.TipoPecaSelect

export type LinhaTipo = Prisma.TipoPecaGetPayload<{ select: typeof SELECAO_TIPO }>

/** Variantes por tipo de peça, somadas a partir dos modelos (sem N+1). */
export async function contarVariantesPorTipo(
  db: Db,
  tipoIds: string[],
): Promise<Map<string, number>> {
  const total = new Map<string, number>()
  if (tipoIds.length === 0) return total
  const modelos = await db.modelo.findMany({
    where: { tipoPecaId: { in: tipoIds } },
    select: { tipoPecaId: true, _count: { select: { variantes: true } } },
  })
  for (const m of modelos) {
    total.set(m.tipoPecaId, (total.get(m.tipoPecaId) ?? 0) + m._count.variantes)
  }
  return total
}

/** Tipos que já têm algum movimento em alguma variante (o ledger não se apaga). */
export async function tiposComMovimento(db: Db, tipoIds: string[]): Promise<Set<string>> {
  if (tipoIds.length === 0) return new Set()
  const achados = await db.tipoPeca.findMany({
    where: {
      id: { in: tipoIds },
      modelos: { some: { variantes: { some: { movimentos: { some: {} } } } } },
    },
    select: { id: true },
  })
  return new Set(achados.map((t) => t.id))
}

export function tipoParaApi(
  linha: LinhaTipo,
  variantes: Map<string, number>,
  comMovimento: ReadonlySet<string>,
): TipoPeca {
  return {
    id: linha.id,
    nome: linha.nome,
    rastreio: linha.rastreio,
    gradeId: linha.gradeId,
    grade: linha.grade,
    condicaoMinLocacao: condicaoMinimaSchema.parse(linha.condicaoMinLocacao),
    limiaresReavaliacao: linha.limiaresReavaliacao,
    prepDias: linha.prepDias,
    higienizacaoDias: linha.higienizacaoDias,
    ativo: linha.ativo,
    totalModelos: linha._count.modelos,
    totalVariantes: variantes.get(linha.id) ?? 0,
    temEstoque: comMovimento.has(linha.id),
    criadoEm: linha.criadoEm.toISOString(),
  }
}

export const SELECAO_MODELO = {
  id: true,
  nome: true,
  descricao: true,
  ativo: true,
  criadoEm: true,
  tipoPeca: { select: { id: true, nome: true, rastreio: true, ativo: true, gradeId: true } },
  _count: { select: { variantes: true } },
} as const satisfies Prisma.ModeloSelect

export type LinhaModelo = Prisma.ModeloGetPayload<{ select: typeof SELECAO_MODELO }>

export function modeloParaApi(linha: LinhaModelo): Modelo {
  return {
    id: linha.id,
    nome: linha.nome,
    descricao: linha.descricao,
    ativo: linha.ativo,
    tipoPeca: linha.tipoPeca,
    totalVariantes: linha._count.variantes,
    criadoEm: linha.criadoEm.toISOString(),
  }
}

export const SELECAO_VARIANTE = {
  id: true,
  cor: true,
  ativo: true,
  estoqueMinimo: true,
  criadoEm: true,
  modelo: {
    select: {
      id: true,
      nome: true,
      ativo: true,
      tipoPeca: { select: { id: true, nome: true, rastreio: true, ativo: true } },
    },
  },
  tamanho: { select: { id: true, rotulo: true, ordem: true } },
} as const satisfies Prisma.VarianteSelect

export type LinhaVariante = Prisma.VarianteGetPayload<{ select: typeof SELECAO_VARIANTE }>

export function varianteParaApi(linha: LinhaVariante): Variante {
  return {
    id: linha.id,
    cor: linha.cor,
    ativo: linha.ativo,
    estoqueMinimo: linha.estoqueMinimo,
    modelo: { id: linha.modelo.id, nome: linha.modelo.nome, ativo: linha.modelo.ativo },
    tipoPeca: linha.modelo.tipoPeca,
    tamanho: linha.tamanho,
    criadoEm: linha.criadoEm.toISOString(),
  }
}

export const SELECAO_KIT = {
  id: true,
  nome: true,
  descricao: true,
  ativo: true,
  criadoEm: true,
  atualizadoEm: true,
  itens: {
    select: {
      id: true,
      ordem: true,
      qtd: true,
      obrigatorio: true,
      regraCor: true,
      corFixa: true,
      condicaoMin: true,
      tipoPeca: {
        select: { id: true, nome: true, rastreio: true, ativo: true, condicaoMinLocacao: true },
      },
      modelo: { select: { id: true, nome: true, ativo: true } },
    },
    orderBy: [{ ordem: 'asc' }, { id: 'asc' }],
  },
} as const satisfies Prisma.KitSelect

export type LinhaKit = Prisma.KitGetPayload<{ select: typeof SELECAO_KIT }>

export function kitParaApi(linha: LinhaKit): Kit {
  return {
    id: linha.id,
    nome: linha.nome,
    descricao: linha.descricao,
    ativo: linha.ativo,
    itens: linha.itens,
    criadoEm: linha.criadoEm.toISOString(),
    atualizadoEm: linha.atualizadoEm.toISOString(),
  }
}
