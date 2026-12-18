import { Prisma } from '../../generated/prisma/client'
import {
  gerarCodigo,
  type Condicao,
  type MotivoBaixa,
  type StatusUnidade,
  type TipoMovimento,
} from '@becas/shared'
import type { Db } from '../mapeadores'
import { ehUnicidade } from '../../comum/prisma-erros'
import { conflito } from '../../comum/erro-api'
import { uuidV7 } from '../../comum/uuid-v7'
import { chaveDoBalde, type Balde } from './carregar'
import type { ItemDeEntrada } from './comandos'
import type { Passo } from './planejar'

/** Um movimento a gravar no livro. */
export interface NovoMovimento {
  tipo: TipoMovimento
  unidadeId: string | null
  varianteId: string
  qtd: number
  condicaoDe: Condicao | null
  condicaoPara: Condicao
  statusDe: StatusUnidade | null
  statusPara: StatusUnidade
  localDeId: string | null
  localParaId: string | null
  motivo: string | null
  motivoBaixa: MotivoBaixa | null
  origemRef: string | null
  loteItemId: string | null
}

export interface DadosDaOperacao {
  operacaoId: string
  usuarioId: string
  em: Date | undefined
}

/**
 * Grava os movimentos da operação e devolve os ids na ordem recebida. Os ids nascem aqui, no código:
 * quem liga as fotos casa cada movimento pelo índice do passo e não pela ordem do RETURNING.
 */
export async function gravarMovimentos(
  db: Db,
  movimentos: NovoMovimento[],
  operacao: DadosDaOperacao,
): Promise<string[]> {
  if (movimentos.length === 0) return []
  // `em` é lido aqui, depois das travas: o instante acompanha a ordem em que as linhas foram tomadas
  const em = operacao.em ?? new Date()
  const ids = movimentos.map(() => uuidV7())
  try {
    await db.movimento.createMany({
      data: movimentos.map((m, i) => ({
        id: ids[i] ?? uuidV7(),
        operacaoId: operacao.operacaoId,
        usuarioId: operacao.usuarioId,
        em,
        ...m,
      })),
    })
  } catch (erro) {
    // única unicidade possível no livro além dos ids: o índice da 0008 (uma correção por baixa)
    if (ehUnicidade(erro)) throw conflito('Esta baixa já foi corrigida por uma entrada.')
    throw erro
  }
  return ids
}

/** Movimento de uma peça a partir do passo calculado pelo shared. */
export function movimentoDoPasso(
  passo: Passo,
  extras: { motivo: string | null; origemRef: string | null },
): NovoMovimento {
  return {
    tipo: passo.tipo,
    unidadeId: passo.unidadeId,
    varianteId: passo.varianteId,
    qtd: passo.qtd,
    condicaoDe: passo.de?.condicao ?? null,
    condicaoPara: passo.para.condicao,
    statusDe: passo.de?.status ?? null,
    statusPara: passo.para.status,
    localDeId: passo.de?.localId ?? null,
    localParaId: passo.para.localId,
    motivo: extras.motivo,
    motivoBaixa: passo.motivoBaixa,
    origemRef: extras.origemRef,
    loteItemId: null,
  }
}

/** Atualiza condição, status, local e usos das unidades de uma vez. */
export async function atualizarUnidades(db: Db, passos: Passo[]): Promise<void> {
  const deUnidade = passos.filter((p) => p.alvo === 'unidade' && p.unidadeId !== null)
  if (deUnidade.length === 0) return
  await db.$executeRaw(
    Prisma.sql`UPDATE unidade u SET
        condicao = v.condicao::condicao,
        status = v.status::status_unidade,
        local_id = v.local_id,
        usos = u.usos + v.soma_uso,
        usos_na_ultima_avaliacao = CASE WHEN v.grava THEN u.usos + v.soma_uso ELSE u.usos_na_ultima_avaliacao END,
        atualizado_em = now()
      FROM unnest(${deUnidade.map((p) => p.unidadeId)}::uuid[], ${deUnidade.map((p) => p.para.condicao)}::text[],
        ${deUnidade.map((p) => p.para.status)}::text[], ${deUnidade.map((p) => p.para.localId)}::uuid[],
        ${deUnidade.map((p) => (p.contaUso ? 1 : 0))}::int[], ${deUnidade.map((p) => p.gravaAvaliacao)}::boolean[])
        AS v(id, condicao, status, local_id, soma_uso, grava)
      WHERE u.id = v.id`,
  )
}

/**
 * Soma o efeito dos passos de peças por quantidade nos baldes: origem menos a quantidade, destino
 * mais a quantidade. Devolve só os baldes cujo saldo líquido muda.
 */
export function efeitoNosBaldes(
  efeitos: { origem: Balde | null; destino: Balde | null; qtd: number }[],
): Map<string, { balde: Balde; delta: number }> {
  const porChave = new Map<string, { balde: Balde; delta: number }>()
  const somar = (balde: Balde | null, delta: number): void => {
    if (balde === null) return
    const chave = chaveDoBalde(balde)
    const atual = porChave.get(chave)
    if (atual === undefined) porChave.set(chave, { balde, delta })
    else atual.delta += delta
  }
  for (const e of efeitos) {
    somar(e.origem, -e.qtd)
    somar(e.destino, e.qtd)
  }
  for (const [chave, item] of porChave) {
    if (item.delta === 0) porChave.delete(chave)
  }
  return porChave
}

/** `qtd = qtd + delta` nos baldes (nunca "ler, somar no código e gravar"). A trava já está tomada. */
export async function atualizarSaldos(
  db: Db,
  efeitos: Map<string, { balde: Balde; delta: number }>,
): Promise<void> {
  const lista = [...efeitos.values()]
  const noSaldo = lista.flatMap((e) => (e.balde.tipo === 'saldo' ? [{ ...e, balde: e.balde }] : []))
  const naFora = lista.flatMap((e) => (e.balde.tipo === 'fora' ? [{ ...e, balde: e.balde }] : []))
  if (noSaldo.length > 0) {
    await db.$executeRaw(
      Prisma.sql`UPDATE saldo s SET qtd = s.qtd + v.delta, atualizado_em = now()
        FROM unnest(${noSaldo.map((e) => e.balde.varianteId)}::uuid[], ${noSaldo.map((e) => e.balde.condicao)}::text[],
          ${noSaldo.map((e) => e.balde.localId)}::uuid[], ${noSaldo.map((e) => e.delta)}::int[]) AS v(variante, cond, local, delta)
        WHERE s.variante_id = v.variante AND s.condicao = v.cond::condicao AND s.local_id = v.local`,
    )
  }
  if (naFora.length > 0) {
    await db.$executeRaw(
      Prisma.sql`UPDATE saldo_fora s SET qtd = s.qtd + v.delta, atualizado_em = now()
        FROM unnest(${naFora.map((e) => e.balde.varianteId)}::uuid[], ${naFora.map((e) => e.balde.condicao)}::text[],
          ${naFora.map((e) => e.balde.status)}::text[], ${naFora.map((e) => e.delta)}::int[]) AS v(variante, cond, status, delta)
        WHERE s.variante_id = v.variante AND s.condicao = v.cond::condicao AND s.status = v.status::status_unidade`,
    )
  }
}

/** Liga as fotos (até 3) aos movimentos indicados. */
export async function ligarFotos(db: Db, movimentoIds: string[], fotoIds: string[]): Promise<void> {
  if (movimentoIds.length === 0 || fotoIds.length === 0) return
  await db.movimentoFoto.createMany({
    data: movimentoIds.flatMap((movimentoId) =>
      fotoIds.map((arquivoId, ordem) => ({ movimentoId, arquivoId, ordem })),
    ),
  })
}

/** Valores de `nextval` da sequência de `unidade.numero`: nunca se repetem, nem com a transação desfeita. */
async function reservarNumeros(db: Db, quantos: number): Promise<number[]> {
  if (quantos === 0) return []
  const linhas = await db.$queryRaw<{ n: bigint }[]>(
    Prisma.sql`SELECT nextval(pg_get_serial_sequence('unidade', 'numero')) AS n FROM generate_series(1, ${quantos}::int)`,
  )
  return linhas.map((l) => Number(l.n))
}

export interface ItemPlanejadoDeEntrada {
  item: ItemDeEntrada
  caminho: string
  rastreio: 'UNITARIO' | 'QUANTIDADE'
  origemRef: string | null
}

/**
 * Cria as unidades dos itens por unidade (em bloco) e monta os movimentos de entrada, um por unidade
 * e um por item de quantidade, na ordem dos itens.
 */
export async function criarEntradas(
  db: Db,
  itens: ItemPlanejadoDeEntrada[],
  tipo: 'ENTRADA_COMPRA' | 'ENTRADA_LEGADO',
): Promise<{ movimentos: NovoMovimento[]; criadas: { id: string; codigo: string }[] }> {
  const unitarios = itens.filter((i) => i.rastreio === 'UNITARIO')
  const totalGeradas = unitarios.reduce(
    (soma, i) => soma + (i.item.codigos === null ? i.item.qtd : 0),
    0,
  )
  const numeros = await reservarNumeros(db, totalGeradas)

  const dados: Prisma.UnidadeCreateManyInput[] = []
  let proximoNumero = 0
  for (const planejado of unitarios) {
    const { item } = planejado
    for (let i = 0; i < item.qtd; i += 1) {
      const comum = {
        varianteId: item.varianteId,
        condicao: item.condicao,
        status: 'DISPONIVEL' as const,
        localId: item.localId,
        loteItemId: item.loteItemId,
        custo: item.custoUnit,
        adquiridaEm: new Date(`${item.adquiridaEm}T00:00:00.000Z`),
      }
      const codigoDaPeca = item.codigos?.[i]
      if (codigoDaPeca === undefined) {
        const numero = numeros[proximoNumero]
        if (numero === undefined) throw new Error('Faltou número reservado para a unidade')
        proximoNumero += 1
        dados.push({ ...comum, numero, codigo: gerarCodigo(numero) })
      } else {
        dados.push({ ...comum, codigo: codigoDaPeca })
      }
    }
  }

  // o código é único: serve para casar cada unidade criada com o seu movimento, sem depender da ordem
  const idPorCodigo = new Map<string, string>()
  if (dados.length > 0) {
    try {
      const gravadas = await db.unidade.createManyAndReturn({
        data: dados,
        select: { id: true, codigo: true },
      })
      for (const g of gravadas) idPorCodigo.set(g.codigo, g.id)
    } catch (erro) {
      if (ehUnicidade(erro)) throw conflito('Já existe uma unidade com um dos códigos informados.')
      throw erro
    }
  }

  const criadas = dados.map((d) => ({ id: idPorCodigo.get(d.codigo) ?? '', codigo: d.codigo }))
  if (criadas.some((c) => c.id === '')) throw new Error('Unidade criada não retornou do banco')

  const movimentos: NovoMovimento[] = []
  let cursor = 0
  for (const planejado of itens) {
    const { item } = planejado
    const base = {
      tipo,
      varianteId: item.varianteId,
      condicaoDe: null,
      condicaoPara: item.condicao,
      statusDe: null,
      statusPara: 'DISPONIVEL' as const,
      localDeId: null,
      localParaId: item.localId,
      motivo: null,
      motivoBaixa: null,
      origemRef: planejado.origemRef,
      loteItemId: item.loteItemId,
    }
    if (planejado.rastreio === 'UNITARIO') {
      for (let i = 0; i < item.qtd; i += 1) {
        const unidade = criadas[cursor]
        if (unidade === undefined) throw new Error('Unidade criada sem movimento')
        cursor += 1
        movimentos.push({ ...base, unidadeId: unidade.id, qtd: 1 })
      }
    } else {
      movimentos.push({ ...base, unidadeId: null, qtd: item.qtd })
    }
  }
  return { movimentos, criadas }
}
