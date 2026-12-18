import { Prisma } from '../generated/prisma/client'
import type { Condicao, StatusUnidade } from '@becas/shared'
import { SELECAO_LOCAL, type Db, type LinhaLocal } from '../almoxarifado/mapeadores'

/**
 * SQL de leitura do inventário (§2 do plano da F3): ramo de locais, retrato da abertura, marca do
 * livro, travas de leitura (`FOR SHARE`) e movimentos depois da marca. Nada aqui escreve no
 * estoque: o inventário grava só nas tabelas de contagem (D-091, guarda estática).
 */

/** `max(movimento.seq)` agora, ou 0 com o livro vazio. */
export async function seqAtual(db: Db): Promise<number> {
  const [linha] = await db.$queryRaw<{ seq: number }[]>(
    Prisma.sql`SELECT COALESCE(MAX(seq), 0)::int AS seq FROM movimento`,
  )
  return linha?.seq ?? 0
}

/** O local e todos os descendentes (inclusive inativos), pela árvore atual. */
export async function ramoDoLocal(db: Db, localId: string): Promise<string[]> {
  const linhas = await db.$queryRaw<{ id: string }[]>(
    Prisma.sql`WITH RECURSIVE ramo AS (
        SELECT id FROM local WHERE id = ${localId}::uuid
        UNION
        SELECT l.id FROM local l JOIN ramo r ON l.pai_id = r.id
      )
      SELECT id FROM ramo ORDER BY id`,
  )
  return linhas.map((l) => l.id)
}

/** Os locais citados e todos os ancestrais: o bastante para o caminho e o "ativo efetivo". */
export async function locaisComAncestrais(db: Db, ids: readonly string[]): Promise<LinhaLocal[]> {
  const unicos = [...new Set(ids)]
  if (unicos.length === 0) return []
  const ramo = await db.$queryRaw<{ id: string }[]>(
    Prisma.sql`WITH RECURSIVE ramo AS (
        SELECT id, pai_id FROM local WHERE id = ANY(${unicos}::uuid[])
        UNION
        SELECT l.id, l.pai_id FROM local l JOIN ramo r ON l.id = r.pai_id
      )
      SELECT id FROM ramo`,
  )
  return db.local.findMany({ where: { id: { in: ramo.map((r) => r.id) } }, select: SELECAO_LOCAL })
}

export interface EscopoRetrato {
  /** Ramo congelado; nulo é o almoxarifado inteiro. */
  locais: readonly string[] | null
  tipoPecaId: string | null
}

export interface UnidadeDoRetrato {
  id: string
  varianteId: string
  condicao: Condicao
  localId: string
}

export interface BaldeDoRetrato {
  varianteId: string
  condicao: Condicao
  localId: string
  qtd: number
}

function filtroDeTipo(tipoPecaId: string | null): Prisma.Sql {
  return tipoPecaId === null ? Prisma.empty : Prisma.sql`AND m.tipo_peca_id = ${tipoPecaId}::uuid`
}

function filtroDeLocal(coluna: Prisma.Sql, locais: readonly string[] | null): Prisma.Sql {
  return locais === null ? Prisma.empty : Prisma.sql`AND ${coluna} = ANY(${[...locais]}::uuid[])`
}

/** Quantas unidades e baldes entrariam no retrato (para o limite, antes de ler tudo). */
export async function tamanhoDoRetrato(
  db: Db,
  escopo: EscopoRetrato,
): Promise<{ unidades: number; baldes: number }> {
  const [linha] = await db.$queryRaw<{ unidades: number; baldes: number }[]>(
    Prisma.sql`SELECT
        (SELECT COUNT(*)::int FROM unidade u
          JOIN variante v ON v.id = u.variante_id JOIN modelo m ON m.id = v.modelo_id
          WHERE u.status IN ('DISPONIVEL', 'SEPARADA')
            ${filtroDeLocal(Prisma.sql`u.local_id`, escopo.locais)} ${filtroDeTipo(escopo.tipoPecaId)}) AS unidades,
        (SELECT COUNT(*)::int FROM saldo s
          JOIN variante v ON v.id = s.variante_id JOIN modelo m ON m.id = v.modelo_id
          WHERE s.qtd > 0
            ${filtroDeLocal(Prisma.sql`s.local_id`, escopo.locais)} ${filtroDeTipo(escopo.tipoPecaId)}) AS baldes`,
  )
  return { unidades: linha?.unidades ?? 0, baldes: linha?.baldes ?? 0 }
}

/** Retrato da abertura: unidades disponíveis ou separadas e baldes com saldo, no escopo. */
export async function lerRetrato(
  db: Db,
  escopo: EscopoRetrato,
): Promise<{ unidades: UnidadeDoRetrato[]; baldes: BaldeDoRetrato[] }> {
  const [unidades, baldes] = await Promise.all([
    db.$queryRaw<{ id: string; variante_id: string; condicao: Condicao; local_id: string }[]>(
      Prisma.sql`SELECT u.id, u.variante_id, u.condicao::text AS condicao, u.local_id
        FROM unidade u
        JOIN variante v ON v.id = u.variante_id JOIN modelo m ON m.id = v.modelo_id
        WHERE u.status IN ('DISPONIVEL', 'SEPARADA') AND u.local_id IS NOT NULL
          ${filtroDeLocal(Prisma.sql`u.local_id`, escopo.locais)} ${filtroDeTipo(escopo.tipoPecaId)}
        ORDER BY u.id`,
    ),
    db.$queryRaw<{ variante_id: string; condicao: Condicao; local_id: string; qtd: number }[]>(
      Prisma.sql`SELECT s.variante_id, s.condicao::text AS condicao, s.local_id, s.qtd
        FROM saldo s
        JOIN variante v ON v.id = s.variante_id JOIN modelo m ON m.id = v.modelo_id
        WHERE s.qtd > 0
          ${filtroDeLocal(Prisma.sql`s.local_id`, escopo.locais)} ${filtroDeTipo(escopo.tipoPecaId)}
        ORDER BY s.variante_id, s.condicao, s.local_id`,
    ),
  ])
  return {
    unidades: unidades.map((u) => ({
      id: u.id,
      varianteId: u.variante_id,
      condicao: u.condicao,
      localId: u.local_id,
    })),
    baldes: baldes.map((b) => ({
      varianteId: b.variante_id,
      condicao: b.condicao,
      localId: b.local_id,
      qtd: b.qtd,
    })),
  }
}

/**
 * Trava de leitura nas unidades contadas, em ordem de id (a mesma do motor, que segura
 * `FOR UPDATE`): a contagem espera o movimento em voo confirmar antes de ler a marca (§2.3).
 */
export async function travarUnidadesParaLeitura(db: Db, ids: readonly string[]): Promise<void> {
  if (ids.length === 0) return
  await db.$queryRaw(
    Prisma.sql`SELECT id FROM unidade WHERE id = ANY(${[...ids]}::uuid[]) ORDER BY id FOR SHARE`,
  )
}

export interface ChaveBalde {
  varianteId: string
  condicao: Condicao
  localId: string
}

/**
 * Trava de leitura nas linhas de saldo contadas, na ordem do motor (variante, condição pela ordem
 * do enum, local). Devolve as chaves (`chaveDoBaldeContado`) que de fato travou. Balde sem linha
 * em `saldo` não tem o que travar: quem grava a contagem usa para ele a marca conservadora (a da
 * abertura), de modo que qualquer movimento no balde depois da abertura o deixe como alterado
 * (F3-REV-01, D-091).
 */
export async function travarBaldesParaLeitura(
  db: Db,
  baldes: readonly ChaveBalde[],
): Promise<Set<string>> {
  if (baldes.length === 0) return new Set()
  const linhas = await db.$queryRaw<
    { variante_id: string; condicao: Condicao; local_id: string }[]
  >(
    Prisma.sql`SELECT s.variante_id, s.condicao::text AS condicao, s.local_id FROM saldo s
      JOIN unnest(${baldes.map((b) => b.varianteId)}::uuid[], ${baldes.map((b) => b.condicao)}::text[],
        ${baldes.map((b) => b.localId)}::uuid[]) AS k(v, c, l)
        ON s.variante_id = k.v AND s.condicao = k.c::condicao AND s.local_id = k.l
      ORDER BY s.variante_id, s.condicao, s.local_id
      FOR SHARE OF s`,
  )
  return new Set(
    linhas.map((l) =>
      chaveDoBaldeContado({ varianteId: l.variante_id, condicao: l.condicao, localId: l.local_id }),
    ),
  )
}

/** Estado atual das unidades citadas. */
export async function estadoDasUnidades(
  db: Db,
  ids: readonly string[],
): Promise<Map<string, { status: StatusUnidade; localId: string | null }>> {
  if (ids.length === 0) return new Map()
  const linhas = await db.$queryRaw<
    { id: string; status: StatusUnidade; local_id: string | null }[]
  >(
    Prisma.sql`SELECT id, status::text AS status, local_id FROM unidade WHERE id = ANY(${[...ids]}::uuid[])`,
  )
  return new Map(linhas.map((l) => [l.id, { status: l.status, localId: l.local_id }]))
}

export function chaveDoBaldeContado(b: ChaveBalde): string {
  return `${b.varianteId}|${b.condicao}|${b.localId}`
}

/** Quantidade atual dos baldes citados; balde sem linha vale 0. */
export async function estadoDosBaldes(
  db: Db,
  baldes: readonly ChaveBalde[],
): Promise<Map<string, number>> {
  if (baldes.length === 0) return new Map()
  const linhas = await db.$queryRaw<
    { variante_id: string; condicao: Condicao; local_id: string; qtd: number }[]
  >(
    Prisma.sql`SELECT s.variante_id, s.condicao::text AS condicao, s.local_id, s.qtd FROM saldo s
      JOIN unnest(${baldes.map((b) => b.varianteId)}::uuid[], ${baldes.map((b) => b.condicao)}::text[],
        ${baldes.map((b) => b.localId)}::uuid[]) AS k(v, c, l)
        ON s.variante_id = k.v AND s.condicao = k.c::condicao AND s.local_id = k.l`,
  )
  return new Map(
    linhas.map((l) => [
      chaveDoBaldeContado({ varianteId: l.variante_id, condicao: l.condicao, localId: l.local_id }),
      l.qtd,
    ]),
  )
}

export interface MovimentoDepoisDaMarca {
  seq: number
  unidadeId: string | null
  varianteId: string
  condicaoDe: Condicao | null
  condicaoPara: Condicao | null
  localDeId: string | null
  localParaId: string | null
}

/**
 * Candidatos a "mexeu depois da contagem": movimentos com `seq` acima da menor marca que tocam as
 * unidades citadas ou, sem unidade, as variantes dos baldes. A regra fina (qual item cada um toca)
 * é a do shared (`movimentoTocaItem`).
 */
export async function movimentosDepoisDe(
  db: Db,
  marcaMinima: number,
  unidadeIds: readonly string[],
  varianteIdsDeBaldes: readonly string[],
): Promise<MovimentoDepoisDaMarca[]> {
  if (unidadeIds.length === 0 && varianteIdsDeBaldes.length === 0) return []
  const linhas = await db.$queryRaw<
    {
      seq: number
      unidade_id: string | null
      variante_id: string
      condicao_de: Condicao | null
      condicao_para: Condicao | null
      local_de_id: string | null
      local_para_id: string | null
    }[]
  >(
    Prisma.sql`SELECT seq, unidade_id, variante_id, condicao_de::text AS condicao_de,
        condicao_para::text AS condicao_para, local_de_id, local_para_id
      FROM movimento
      WHERE seq > ${marcaMinima}
        AND (unidade_id = ANY(${[...unidadeIds]}::uuid[])
          OR (unidade_id IS NULL AND variante_id = ANY(${[...varianteIdsDeBaldes]}::uuid[])))
      ORDER BY seq`,
  )
  return linhas.map((l) => ({
    seq: l.seq,
    unidadeId: l.unidade_id,
    varianteId: l.variante_id,
    condicaoDe: l.condicao_de,
    condicaoPara: l.condicao_para,
    localDeId: l.local_de_id,
    localParaId: l.local_para_id,
  }))
}
