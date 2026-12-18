import { Prisma } from '../generated/prisma/client'
import type { Db } from './mapeadores'

/**
 * Unidade (`u`) com algum limiar do tipo (`t.limiares_reavaliacao`) cruzado desde a última avaliação
 * (D-049): `usos_na_ultima_avaliacao < limiar <= usos`. A unidade baixada nunca entra na fila.
 */
const PENDENTE = Prisma.sql`u.status <> 'BAIXADA'::status_unidade AND EXISTS (
  SELECT 1 FROM unnest(t.limiares_reavaliacao) AS l
  WHERE u.usos_na_ultima_avaliacao < l AND l <= u.usos)`

const DE_UNIDADE_A_TIPO = Prisma.sql`unidade u
  JOIN variante v ON v.id = u.variante_id
  JOIN modelo m ON m.id = v.modelo_id
  JOIN tipo_peca t ON t.id = m.tipo_peca_id`

/** Ids das unidades pendentes de reavaliação. */
export async function idsPendentesDeReavaliacao(db: Db): Promise<string[]> {
  const linhas = await db.$queryRaw<{ id: string }[]>(
    Prisma.sql`SELECT u.id FROM ${DE_UNIDADE_A_TIPO} WHERE ${PENDENTE}`,
  )
  return linhas.map((l) => l.id)
}

/** Quantas unidades estão pendentes de reavaliação. */
export async function contarPendentesDeReavaliacao(db: Db): Promise<number> {
  const [linha] = await db.$queryRaw<{ total: bigint }[]>(
    Prisma.sql`SELECT count(*) AS total FROM ${DE_UNIDADE_A_TIPO} WHERE ${PENDENTE}`,
  )
  return Number(linha?.total ?? 0)
}
