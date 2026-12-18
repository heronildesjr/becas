import {
  calcularTransicao,
  chaveFora,
  chaveSaldo,
  reconstruirSaldos,
  reconstruirUnidade,
  type EstadoPeca,
  type MotivoBaixa,
  type MovimentoDoLivro,
  type ParametrosMovimento,
} from '@becas/shared'
import type { PrismaClient } from '../generated/prisma/client'
import type { Db } from './mapeadores'

export interface Divergencia {
  /** O que diverge: `unidade B0000001`, `saldo <variante|condição|local>`, `movimento 12`. */
  alvo: string
  /** O campo: `condicao`, `status`, `localId`, `usos`, `usosNaUltimaAvaliacao`, `qtd`, `historia`, `rastreio`,
   * `varianteId` (movimento de outra variante que a da unidade) e `regra` (movimento que a tabela de transições não aceita). */
  campo: string
  projecao: string | number | null
  reconstruido: string | number | null
}

export interface ResultadoConsistencia {
  ok: boolean
  divergencias: Divergencia[]
}

/**
 * Roda `verificarConsistencia` numa foto única do banco: transação `RepeatableRead` somente leitura.
 * Sem isso, cada leitura veria um instante diferente e um movimento gravado no meio da conferência
 * viraria divergência falsa. Serve a quem confere um banco que continua recebendo movimentos.
 */
export function verificarConsistenciaEmFoto(prisma: PrismaClient): Promise<ResultadoConsistencia> {
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SET TRANSACTION READ ONLY`
      return verificarConsistencia(tx)
    },
    { isolationLevel: 'RepeatableRead', timeout: 120_000, maxWait: 10_000 },
  )
}

/**
 * Compara as projeções (`unidade`, `saldo`, `saldo_fora`) com o que o livro de movimentos conta.
 * Lê o livro inteiro por `seq` e reconstrói pelas funções do shared. Só leitura.
 */
export async function verificarConsistencia(db: Db): Promise<ResultadoConsistencia> {
  const [linhas, unidades, saldos, fora, variantes] = await Promise.all([
    db.movimento.findMany({
      orderBy: { seq: 'asc' },
      select: {
        seq: true,
        tipo: true,
        unidadeId: true,
        varianteId: true,
        qtd: true,
        condicaoDe: true,
        condicaoPara: true,
        statusDe: true,
        statusPara: true,
        localDeId: true,
        localParaId: true,
        motivoBaixa: true,
      },
    }),
    db.unidade.findMany({
      select: {
        id: true,
        codigo: true,
        varianteId: true,
        condicao: true,
        status: true,
        localId: true,
        usos: true,
        usosNaUltimaAvaliacao: true,
      },
    }),
    db.saldo.findMany({ where: { qtd: { gt: 0 } } }),
    db.saldoFora.findMany({ where: { qtd: { gt: 0 } } }),
    db.variante.findMany({
      select: { id: true, modelo: { select: { tipoPeca: { select: { rastreio: true } } } } },
    }),
  ])
  const livro: MovimentoDoLivro[] = linhas
  const varianteDaUnidade = new Map(unidades.map((u) => [u.id, u.varianteId]))
  const motivoBaixaDe = new Map(linhas.map((l) => [l.seq, l.motivoBaixa]))
  const divergencias: Divergencia[] = []
  const rastreioDe = new Map(variantes.map((v) => [v.id, v.modelo.tipoPeca.rastreio]))

  const movimentosPorUnidade = new Map<string, MovimentoDoLivro[]>()
  for (const m of livro) {
    if (m.unidadeId !== null) {
      const lista = movimentosPorUnidade.get(m.unidadeId)
      if (lista === undefined) movimentosPorUnidade.set(m.unidadeId, [m])
      else lista.push(m)
    }
    const rastreio = rastreioDe.get(m.varianteId)
    if (m.unidadeId !== null) {
      const varianteDaPeca = varianteDaUnidade.get(m.unidadeId)
      if (varianteDaPeca !== undefined && varianteDaPeca !== m.varianteId) {
        divergencias.push({
          alvo: `movimento ${m.seq}`,
          campo: 'varianteId',
          projecao: varianteDaPeca,
          reconstruido: m.varianteId,
        })
      }
    }
    if (rastreio !== undefined) {
      const falha = violaTransicao(m, motivoBaixaDe.get(m.seq) ?? null, rastreio)
      if (falha !== null) {
        divergencias.push({
          alvo: `movimento ${m.seq}`,
          campo: 'regra',
          projecao: m.tipo,
          reconstruido: falha,
        })
      }
    }
    if (m.unidadeId !== null && rastreio !== 'UNITARIO') {
      divergencias.push({
        alvo: `movimento ${m.seq}`,
        campo: 'rastreio',
        projecao: 'unidade',
        reconstruido: 'variante por quantidade',
      })
    }
    if (m.unidadeId === null && rastreio !== 'QUANTIDADE') {
      divergencias.push({
        alvo: `movimento ${m.seq}`,
        campo: 'rastreio',
        projecao: 'quantidade',
        reconstruido: 'variante com unidade',
      })
    }
  }

  for (const unidade of unidades) {
    const alvo = `unidade ${unidade.codigo}`
    if (rastreioDe.get(unidade.varianteId) !== 'UNITARIO') {
      divergencias.push({
        alvo,
        campo: 'rastreio',
        projecao: 'unidade',
        reconstruido: 'variante por quantidade',
      })
    }
    const reconstruida = reconstruirUnidade(movimentosPorUnidade.get(unidade.id) ?? [])
    for (const problema of reconstruida.problemas) {
      divergencias.push({ alvo, campo: 'historia', projecao: null, reconstruido: problema })
    }
    if (!movimentosPorUnidade.has(unidade.id)) continue
    const campos = [
      ['condicao', unidade.condicao, reconstruida.condicao],
      ['status', unidade.status, reconstruida.status],
      ['localId', unidade.localId, reconstruida.localId],
      ['usos', unidade.usos, reconstruida.usos],
      ['usosNaUltimaAvaliacao', unidade.usosNaUltimaAvaliacao, reconstruida.usosNaUltimaAvaliacao],
    ] as const
    for (const [campo, projecao, esperado] of campos) {
      if (projecao !== esperado)
        divergencias.push({ alvo, campo, projecao, reconstruido: esperado })
    }
  }

  const reconstruido = reconstruirSaldos(livro)
  for (const problema of reconstruido.problemas) {
    divergencias.push({ alvo: 'saldos', campo: 'historia', projecao: null, reconstruido: problema })
  }
  comparar(
    divergencias,
    'saldo',
    new Map(saldos.map((s) => [chaveSaldo(s.varianteId, s.condicao, s.localId), s.qtd])),
    reconstruido.saldos,
  )
  comparar(
    divergencias,
    'saldo_fora',
    new Map(fora.map((s) => [chaveFora(s.varianteId, s.condicao, s.status), s.qtd])),
    reconstruido.fora,
  )

  return { ok: divergencias.length === 0, divergencias }
}

/**
 * Repassa o movimento gravado pela tabela de transições do shared: devolve o motivo se a tabela não
 * o aceitaria (ou se levaria a outro estado de destino), ou `null` se está de acordo.
 */
function violaTransicao(
  m: MovimentoDoLivro,
  motivoBaixa: MotivoBaixa | null,
  rastreio: 'UNITARIO' | 'QUANTIDADE',
): string | null {
  const de: EstadoPeca | null =
    m.statusDe === null || m.condicaoDe === null
      ? null
      : { condicao: m.condicaoDe, status: m.statusDe, localId: m.localDeId }
  const parametros: ParametrosMovimento = {
    destino: m.statusPara,
    localParaId: m.localParaId,
    condicaoPara: m.condicaoPara,
    ...(motivoBaixa === null ? {} : { motivoBaixa }),
  }
  const r = calcularTransicao(m.tipo, de, parametros, rastreio)
  if (!r.ok) return r.mensagem
  if (
    r.para.condicao !== m.condicaoPara ||
    r.para.status !== m.statusPara ||
    r.para.localId !== m.localParaId
  ) {
    return 'o destino gravado difere do que a tabela de transições calcula'
  }
  return null
}

/** Só baldes com `qtd > 0` entram: o reconstruído omite os zerados. */
function comparar(
  saida: Divergencia[],
  tabela: string,
  projecao: ReadonlyMap<string, number>,
  esperado: ReadonlyMap<string, number>,
): void {
  for (const chave of new Set([...projecao.keys(), ...esperado.keys()])) {
    const gravado = projecao.get(chave) ?? 0
    const reconstruido = esperado.get(chave) ?? 0
    if (gravado !== reconstruido) {
      saida.push({ alvo: `${tabela} ${chave}`, campo: 'qtd', projecao: gravado, reconstruido })
    }
  }
}
