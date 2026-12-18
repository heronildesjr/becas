import type { Prisma, StatusUnidade } from '../generated/prisma/client'
import type { Db } from './mapeadores'

/**
 * Status em que a peça aceita `MUDANCA_CONDICAO` (a reavaliação é feita por ela). Extraviada e baixada
 * ficam fora da fila e da contagem; em uso e separada voltam a contar quando a peça retorna.
 */
export const STATUS_QUE_ACEITAM_REAVALIACAO: readonly StatusUnidade[] = [
  'DISPONIVEL',
  'HIGIENIZACAO',
  'MANUTENCAO',
]

export const aceitaReavaliacao = (status: StatusUnidade): boolean =>
  STATUS_QUE_ACEITAM_REAVALIACAO.includes(status)

/** Os limiares cadastrados por tipo de peça, só dos tipos que têm algum. */
async function tiposComLimiares(db: Db): Promise<{ id: string; limiares: number[] }[]> {
  const tipos = await db.tipoPeca.findMany({
    select: { id: true, limiaresReavaliacao: true },
  })
  return tipos
    .filter((t) => t.limiaresReavaliacao.length > 0)
    .map((t) => ({ id: t.id, limiares: t.limiaresReavaliacao }))
}

/**
 * Filtro das unidades com algum limiar do tipo cruzado desde a última avaliação (D-049):
 * `usos_na_ultima_avaliacao < limiar <= usos`, em peça que aceita reavaliação. É uma condição na própria
 * consulta (o Postgres junta com o tipo), sem lista de ids: serve à fila, ao total e a qualquer outro filtro.
 */
export async function filtroPendenteDeReavaliacao(db: Db): Promise<Prisma.UnidadeWhereInput> {
  const tipos = await tiposComLimiares(db)
  return {
    status: { in: [...STATUS_QUE_ACEITAM_REAVALIACAO] },
    OR: tipos.map((t) => ({
      variante: { modelo: { tipoPecaId: t.id } },
      OR: t.limiares.map((limiar) => ({
        usos: { gte: limiar },
        usosNaUltimaAvaliacao: { lt: limiar },
      })),
    })),
  }
}

/** Quantas unidades estão pendentes de reavaliação. */
export async function contarPendentesDeReavaliacao(db: Db): Promise<number> {
  return db.unidade.count({ where: await filtroPendenteDeReavaliacao(db) })
}
