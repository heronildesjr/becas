import { Prisma } from '../../generated/prisma/client'
import type { Condicao, Rastreio, StatusUnidade } from '@becas/shared'
import {
  STATUS_UNIDADE,
  chaveFora,
  chaveSaldo,
  indiceCondicao,
  statusTemLocal,
} from '@becas/shared'
import { SELECAO_LOCAL, type Db, type LinhaLocal } from '../mapeadores'

/** Estado de uma unidade lida já com a trava de linha. */
export interface LinhaUnidade {
  id: string
  codigo: string
  varianteId: string
  condicao: Condicao
  status: StatusUnidade
  localId: string | null
  usos: number
  usosNaUltimaAvaliacao: number
}

export interface VarianteFato {
  id: string
  rotulo: string
  rastreio: Rastreio
  /** Variante e tipo de peça ativos. */
  ativa: boolean
}

export interface Fatos {
  variantes: Map<string, VarianteFato>
  locais: Map<string, LinhaLocal>
}

/** Um balde de peças por quantidade: o que está disponível em um local, ou fora do almoxarifado. */
export type Balde =
  | { tipo: 'saldo'; varianteId: string; condicao: Condicao; localId: string }
  | { tipo: 'fora'; varianteId: string; condicao: Condicao; status: StatusUnidade }

export function chaveDoBalde(balde: Balde): string {
  return balde.tipo === 'saldo'
    ? chaveSaldo(balde.varianteId, balde.condicao, balde.localId)
    : chaveFora(balde.varianteId, balde.condicao, balde.status)
}

/** O balde onde a peça está (ou vai ficar). Extraviada e baixada saem do acervo: sem balde. */
export function baldeDe(
  varianteId: string,
  estado: { condicao: Condicao; status: StatusUnidade; localId: string | null } | null,
): Balde | null {
  if (estado === null) return null
  if (statusTemLocal(estado.status)) {
    return estado.localId === null
      ? null
      : { tipo: 'saldo', varianteId, condicao: estado.condicao, localId: estado.localId }
  }
  if (
    estado.status === 'EM_USO' ||
    estado.status === 'HIGIENIZACAO' ||
    estado.status === 'MANUTENCAO'
  ) {
    return { tipo: 'fora', varianteId, condicao: estado.condicao, status: estado.status }
  }
  return null
}

interface LinhaCrua {
  id: string
  codigo: string
  variante_id: string
  condicao: Condicao
  status: StatusUnidade
  local_id: string | null
  usos: number
  usos_na_ultima_avaliacao: number
}

/**
 * Trava as unidades em ordem de id (`FOR UPDATE`) e devolve o estado já travado. A ordem fixa evita
 * deadlock entre duas operações em lote que tocam as mesmas peças em ordens opostas.
 */
export async function travarUnidades(db: Db, ids: string[]): Promise<Map<string, LinhaUnidade>> {
  if (ids.length === 0) return new Map()
  const linhas = await db.$queryRaw<LinhaCrua[]>(
    Prisma.sql`SELECT id, codigo, variante_id, condicao::text AS condicao, status::text AS status,
        local_id, usos, usos_na_ultima_avaliacao
      FROM unidade WHERE id = ANY(${ids}::uuid[]) ORDER BY id FOR UPDATE`,
  )
  return new Map(
    linhas.map((l) => [
      l.id,
      {
        id: l.id,
        codigo: l.codigo,
        varianteId: l.variante_id,
        condicao: l.condicao,
        status: l.status,
        localId: l.local_id,
        usos: l.usos,
        usosNaUltimaAvaliacao: l.usos_na_ultima_avaliacao,
      },
    ]),
  )
}

/** Os locais citados e todos os ancestrais deles: o bastante para o caminho e o "ativo efetivo". */
async function carregarLocais(db: Db, localIds: string[]): Promise<LinhaLocal[]> {
  if (localIds.length === 0) return []
  const ramo = await db.$queryRaw<{ id: string }[]>(
    Prisma.sql`WITH RECURSIVE ramo AS (
        SELECT id, pai_id FROM local WHERE id = ANY(${localIds}::uuid[])
        UNION
        SELECT l.id, l.pai_id FROM local l JOIN ramo r ON l.id = r.pai_id
      )
      SELECT id FROM ramo`,
  )
  return db.local.findMany({
    where: { id: { in: ramo.map((r) => r.id) } },
    select: SELECAO_LOCAL,
  })
}

/**
 * Variantes citadas (rastreio, se estão ativas) e só os locais citados com seus ancestrais: ler a
 * árvore inteira em transação serializável criaria dependência com qualquer mudança em outro local.
 */
export async function carregarFatos(
  db: Db,
  varianteIds: string[],
  localIds: string[],
): Promise<Fatos> {
  const [variantes, locais] = await Promise.all([
    varianteIds.length === 0
      ? []
      : db.variante.findMany({
          where: { id: { in: varianteIds } },
          select: {
            id: true,
            cor: true,
            ativo: true,
            tamanho: { select: { rotulo: true } },
            modelo: {
              select: { nome: true, tipoPeca: { select: { rastreio: true, ativo: true } } },
            },
          },
        }),
    carregarLocais(db, [...new Set(localIds)]),
  ])
  return {
    variantes: new Map(
      variantes.map((v) => [
        v.id,
        {
          id: v.id,
          rotulo: `${v.modelo.nome} ${v.tamanho.rotulo} ${v.cor}`,
          rastreio: v.modelo.tipoPeca.rastreio,
          ativa: v.ativo && v.modelo.tipoPeca.ativo,
        },
      ]),
    ),
    locais: new Map(locais.map((l) => [l.id, l])),
  }
}

const compararTexto = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)

/** Mesma ordem do `ORDER BY` das consultas: condição e status pela ordem do enum, ids como texto. */
function compararBaldes(a: Balde, b: Balde): number {
  const porVariante = compararTexto(a.varianteId, b.varianteId)
  if (porVariante !== 0) return porVariante
  const porCondicao = indiceCondicao(a.condicao) - indiceCondicao(b.condicao)
  if (porCondicao !== 0) return porCondicao
  if (a.tipo === 'saldo' && b.tipo === 'saldo') return compararTexto(a.localId, b.localId)
  if (a.tipo === 'fora' && b.tipo === 'fora') {
    return STATUS_UNIDADE.indexOf(a.status) - STATUS_UNIDADE.indexOf(b.status)
  }
  return 0
}

interface SaldoCru {
  variante_id: string
  condicao: Condicao
  local_id: string
  qtd: number
}
interface ForaCru {
  variante_id: string
  condicao: Condicao
  status: StatusUnidade
  qtd: number
}

/**
 * Garante a linha dos baldes de destino (`INSERT ... ON CONFLICT DO NOTHING`, com `qtd = 0`) e trava
 * todos os baldes citados com `FOR UPDATE`. A ordem das travas é a do `ORDER BY` de cada consulta:
 * primeiro `saldo` (variante, condição na ordem do enum, local) e depois `saldo_fora` (variante,
 * condição na ordem do enum, status na ordem do enum). Os `INSERT` usam a mesma ordem. Devolve a quantidade de cada balde travado;
 * balde de origem que não existe fica de fora (vale zero).
 */
export async function travarBaldes(
  db: Db,
  origens: Balde[],
  destinos: Balde[],
): Promise<Map<string, number>> {
  const ordenar = (baldes: Balde[]): Balde[] => {
    const porChave = new Map(baldes.map((b) => [chaveDoBalde(b), b]))
    return [...porChave.values()].sort(compararBaldes)
  }
  const emSaldo = (baldes: Balde[]) =>
    ordenar(baldes).flatMap((b) => (b.tipo === 'saldo' ? [b] : []))
  const emFora = (baldes: Balde[]) => ordenar(baldes).flatMap((b) => (b.tipo === 'fora' ? [b] : []))

  const quantidades = new Map<string, number>()

  const destSaldo = emSaldo(destinos)
  if (destSaldo.length > 0) {
    await db.$executeRaw(
      Prisma.sql`INSERT INTO saldo (variante_id, condicao, local_id, qtd, atualizado_em)
        SELECT k.v, k.c::condicao, k.l, 0, now()
        FROM unnest(${destSaldo.map((b) => b.varianteId)}::uuid[], ${destSaldo.map((b) => b.condicao)}::text[],
          ${destSaldo.map((b) => b.localId)}::uuid[]) AS k(v, c, l)
        ON CONFLICT DO NOTHING`,
    )
  }
  const destFora = emFora(destinos)
  if (destFora.length > 0) {
    await db.$executeRaw(
      Prisma.sql`INSERT INTO saldo_fora (variante_id, condicao, status, qtd, atualizado_em)
        SELECT k.v, k.c::condicao, k.s::status_unidade, 0, now()
        FROM unnest(${destFora.map((b) => b.varianteId)}::uuid[], ${destFora.map((b) => b.condicao)}::text[],
          ${destFora.map((b) => b.status)}::text[]) AS k(v, c, s)
        ON CONFLICT DO NOTHING`,
    )
  }

  const todosSaldo = emSaldo([...origens, ...destinos])
  if (todosSaldo.length > 0) {
    const linhas = await db.$queryRaw<SaldoCru[]>(
      Prisma.sql`SELECT s.variante_id, s.condicao::text AS condicao, s.local_id, s.qtd
        FROM saldo s
        JOIN unnest(${todosSaldo.map((b) => b.varianteId)}::uuid[], ${todosSaldo.map((b) => b.condicao)}::text[],
          ${todosSaldo.map((b) => b.localId)}::uuid[]) AS k(v, c, l)
          ON s.variante_id = k.v AND s.condicao = k.c::condicao AND s.local_id = k.l
        ORDER BY s.variante_id, s.condicao, s.local_id
        FOR UPDATE OF s`,
    )
    for (const l of linhas) {
      quantidades.set(chaveSaldo(l.variante_id, l.condicao, l.local_id), l.qtd)
    }
  }
  const todosFora = emFora([...origens, ...destinos])
  if (todosFora.length > 0) {
    const linhas = await db.$queryRaw<ForaCru[]>(
      Prisma.sql`SELECT s.variante_id, s.condicao::text AS condicao, s.status::text AS status, s.qtd
        FROM saldo_fora s
        JOIN unnest(${todosFora.map((b) => b.varianteId)}::uuid[], ${todosFora.map((b) => b.condicao)}::text[],
          ${todosFora.map((b) => b.status)}::text[]) AS k(v, c, st)
          ON s.variante_id = k.v AND s.condicao = k.c::condicao AND s.status = k.st::status_unidade
        ORDER BY s.variante_id, s.condicao, s.status
        FOR UPDATE OF s`,
    )
    for (const l of linhas) {
      quantidades.set(chaveFora(l.variante_id, l.condicao, l.status), l.qtd)
    }
  }
  return quantidades
}
