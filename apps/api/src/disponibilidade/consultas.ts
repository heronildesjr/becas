import type { Condicao, PecasPorCondicao, ReservaDaVariante } from '@becas/shared'
import { Prisma } from '../generated/prisma/client'
import type { Db } from '../almoxarifado/mapeadores'

/**
 * Leituras da disponibilidade, usadas pelo DisponibilidadeService e pelos montáveis numa data.
 * Só leitura. Datas `date` do Postgres viram "AAAA-MM-DD" (to_char, sem passar por fuso).
 */

/**
 * O predicado único de reserva que conta (§2.3 do plano da F5): ativa e, se for hold, ainda não
 * expirado. Quem decide a expiração é o relógio do banco; não há job (RN-05).
 */
export const RESERVA_CONTA = Prisma.sql`r.ativa AND (r.expira_em IS NULL OR r.expira_em > now())`

/**
 * "AAAA-MM-DD" para coluna `date` pelo client do Prisma (meia-noite UTC). Em SQL cru, passar o
 * texto com `::date`: um `Date` do JS viraria horário local da sessão e podia cair no dia anterior.
 */
export const comoData = (data: string): Date => new Date(`${data}T00:00:00.000Z`)
/** Coluna `date` lida pelo Prisma (meia-noite UTC) para "AAAA-MM-DD". */
export const deData = (valor: Date): string => valor.toISOString().slice(0, 10)

interface LinhaCapacidade {
  variante_id: string
  condicao: Condicao
  qtd: bigint
}

/**
 * Capacidade por variante e condição exata (RN-03): peças em status não impeditivo (disponível,
 * separada, em uso, higienização), de unidades e de saldos, só de variante, modelo e tipo ativos.
 * Variante sem peça não aparece no mapa.
 */
export async function capacidadePorVariante(
  db: Db,
  varianteIds: readonly string[],
): Promise<Map<string, PecasPorCondicao>> {
  const mapa = new Map<string, PecasPorCondicao>()
  if (varianteIds.length === 0) return mapa
  const ids = [...varianteIds]
  const linhas = await db.$queryRaw<LinhaCapacidade[]>(Prisma.sql`
    WITH fontes AS (
      SELECT u.variante_id, u.condicao, COUNT(*)::bigint AS qtd
        FROM unidade u
        WHERE u.variante_id = ANY(${ids}::uuid[])
          AND u.status IN ('DISPONIVEL', 'SEPARADA', 'EM_USO', 'HIGIENIZACAO')
        GROUP BY u.variante_id, u.condicao
      UNION ALL
      SELECT s.variante_id, s.condicao, SUM(s.qtd)::bigint
        FROM saldo s
        WHERE s.variante_id = ANY(${ids}::uuid[]) AND s.qtd > 0
        GROUP BY s.variante_id, s.condicao
      UNION ALL
      SELECT f.variante_id, f.condicao, SUM(f.qtd)::bigint
        FROM saldo_fora f
        WHERE f.variante_id = ANY(${ids}::uuid[]) AND f.qtd > 0
          AND f.status IN ('SEPARADA', 'EM_USO', 'HIGIENIZACAO')
        GROUP BY f.variante_id, f.condicao
    )
    SELECT fo.variante_id, fo.condicao::text AS condicao, SUM(fo.qtd)::bigint AS qtd
      FROM fontes fo
      JOIN variante v ON v.id = fo.variante_id
      JOIN modelo m ON m.id = v.modelo_id
      JOIN tipo_peca t ON t.id = m.tipo_peca_id
      WHERE v.ativo AND m.ativo AND t.ativo
      GROUP BY fo.variante_id, fo.condicao`)
  for (const l of linhas) {
    const atual = mapa.get(l.variante_id) ?? {}
    atual[l.condicao] = (atual[l.condicao] ?? 0) + Number(l.qtd)
    mapa.set(l.variante_id, atual)
  }
  return mapa
}

interface LinhaReserva {
  variante_id: string
  condicao_minima: Condicao
  qtd: number
  inicio: string
  fim: string
}

/** Reservas que contam (RESERVA_CONTA) das variantes, cujo bloqueio cruza `[inicio, fim]`. */
export async function reservasQueContam(
  db: Db,
  varianteIds: readonly string[],
  inicio: string,
  fim: string,
): Promise<ReservaDaVariante[]> {
  if (varianteIds.length === 0) return []
  const linhas = await db.$queryRaw<LinhaReserva[]>(Prisma.sql`
    SELECT r.variante_id, r.condicao_minima::text AS condicao_minima, r.qtd,
        to_char(r.inicio, 'YYYY-MM-DD') AS inicio, to_char(r.fim, 'YYYY-MM-DD') AS fim
      FROM reserva r
      WHERE r.variante_id = ANY(${[...varianteIds]}::uuid[])
        AND ${RESERVA_CONTA}
        AND daterange(r.inicio, r.fim, '[]') && daterange(${inicio}::date, ${fim}::date, '[]')
      ORDER BY r.variante_id, r.inicio, r.id`)
  return linhas.map((l) => ({
    varianteId: l.variante_id,
    condicaoMinima: l.condicao_minima,
    qtd: l.qtd,
    inicio: l.inicio,
    fim: l.fim,
  }))
}
