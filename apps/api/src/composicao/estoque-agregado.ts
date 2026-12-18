import { Prisma } from '../generated/prisma/client'
import type { Condicao, LinhaEstoque, StatusUnidade } from '@becas/shared'
import type { Db } from '../almoxarifado/mapeadores'

/** Teto de conversão de `SUM`/`COUNT` (bigint no Postgres): acima disso o número perde precisão. */
const TETO = Number.MAX_SAFE_INTEGER

/** `bigint` do Postgres para `number`, com teto conferido. */
export function paraNumero(valor: bigint | number): number {
  const numero = typeof valor === 'bigint' ? Number(valor > BigInt(TETO) ? TETO : valor) : valor
  return Math.min(numero, TETO)
}

interface LinhaCrua {
  variante_id: string
  tipo_peca_id: string
  modelo_id: string
  tamanho_id: string
  cor_chave: string
  cor: string
  condicao: Condicao
  status: StatusUnidade
  qtd: bigint
}

/**
 * Estoque agregado por variante, condição e status (§3.2 do plano da F3), só de variantes com
 * ativo efetivo (variante, modelo e tipo ativos, D-045). Três fontes numa ida ao banco:
 * `unidade` (sem extraviada e baixada), `saldo` (disponível, somando os locais) e `saldo_fora`.
 * Com `tipoPecaIds`, só esses tipos. Só leitura: alimenta montáveis, alertas e painel.
 */
export async function carregarEstoqueAgregado(
  db: Db,
  tipoPecaIds?: readonly string[],
): Promise<LinhaEstoque[]> {
  if (tipoPecaIds !== undefined && tipoPecaIds.length === 0) return []
  const filtroTipo =
    tipoPecaIds === undefined
      ? Prisma.empty
      : Prisma.sql`AND m.tipo_peca_id = ANY(${[...tipoPecaIds]}::uuid[])`
  const linhas = await db.$queryRaw<LinhaCrua[]>(
    Prisma.sql`WITH fontes AS (
        SELECT u.variante_id, u.condicao, u.status, COUNT(*)::bigint AS qtd
          FROM unidade u
          WHERE u.status NOT IN ('EXTRAVIADA', 'BAIXADA')
          GROUP BY u.variante_id, u.condicao, u.status
        UNION ALL
        SELECT s.variante_id, s.condicao, 'DISPONIVEL'::status_unidade, SUM(s.qtd)::bigint
          FROM saldo s
          WHERE s.qtd > 0
          GROUP BY s.variante_id, s.condicao
        UNION ALL
        SELECT f.variante_id, f.condicao, f.status, SUM(f.qtd)::bigint
          FROM saldo_fora f
          WHERE f.qtd > 0
          GROUP BY f.variante_id, f.condicao, f.status
      )
      SELECT v.id AS variante_id, m.tipo_peca_id, v.modelo_id, v.tamanho_id, v.cor_chave, v.cor,
          fo.condicao::text AS condicao, fo.status::text AS status, SUM(fo.qtd)::bigint AS qtd
        FROM fontes fo
        JOIN variante v ON v.id = fo.variante_id
        JOIN modelo m ON m.id = v.modelo_id
        JOIN tipo_peca t ON t.id = m.tipo_peca_id
        WHERE v.ativo AND m.ativo AND t.ativo ${filtroTipo}
        GROUP BY v.id, m.tipo_peca_id, v.modelo_id, v.tamanho_id, v.cor_chave, v.cor, fo.condicao, fo.status
        ORDER BY v.id, fo.condicao, fo.status`,
  )
  return linhas.map((l) => ({
    varianteId: l.variante_id,
    tipoPecaId: l.tipo_peca_id,
    modeloId: l.modelo_id,
    tamanhoId: l.tamanho_id,
    corChave: l.cor_chave,
    cor: l.cor,
    condicao: l.condicao,
    status: l.status,
    qtd: paraNumero(l.qtd),
  }))
}
