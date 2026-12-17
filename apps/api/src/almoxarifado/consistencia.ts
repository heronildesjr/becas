import {
  chaveFora,
  chaveSaldo,
  reconstruirSaldos,
  reconstruirUnidade,
  type MovimentoDoLivro,
} from '@becas/shared'
import type { Db } from './mapeadores'

export interface Divergencia {
  /** O que diverge: `unidade B0000001`, `saldo <variante|condição|local>`, `movimento 12`. */
  alvo: string
  /** O campo: `condicao`, `status`, `localId`, `usos`, `usosNaUltimaAvaliacao`, `qtd`, `historia`, `rastreio`. */
  campo: string
  projecao: string | number | null
  reconstruido: string | number | null
}

export interface ResultadoConsistencia {
  ok: boolean
  divergencias: Divergencia[]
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
