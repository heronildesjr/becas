import type { Grade } from '@becas/shared'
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
