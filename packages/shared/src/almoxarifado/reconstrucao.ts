import type { Condicao } from '../catalogo/enums'
import { statusTemLocal, type StatusUnidade, type TipoMovimento } from './enums'

export interface MovimentoDoLivro {
  seq: number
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
}

export interface UnidadeReconstruida {
  condicao: Condicao
  status: StatusUnidade
  localId: string | null
  usos: number
  usosNaUltimaAvaliacao: number
  problemas: string[]
}

function ehEntrada(tipo: TipoMovimento): boolean {
  return tipo === 'ENTRADA_COMPRA' || tipo === 'ENTRADA_LEGADO'
}

/**
 * Repassa os movimentos de uma unidade na ordem de `seq` e devolve o estado a que eles levam.
 * Acusa: primeiro movimento que não é entrada, origem diferente do estado anterior, entrada repetida
 * e movimento de mais de uma peça.
 */
export function reconstruirUnidade(movimentos: readonly MovimentoDoLivro[]): UnidadeReconstruida {
  const ordenados = [...movimentos].sort((a, b) => a.seq - b.seq)
  const problemas: string[] = []
  const estado: UnidadeReconstruida = {
    condicao: 'NOVA',
    status: 'DISPONIVEL',
    localId: null,
    usos: 0,
    usosNaUltimaAvaliacao: 0,
    problemas,
  }
  if (ordenados.length === 0) {
    problemas.push('Unidade sem movimentos')
    return estado
  }
  ordenados.forEach((m, indice) => {
    const onde = `movimento ${m.seq} (${m.tipo})`
    if (m.qtd !== 1) problemas.push(`${onde}: movimento de unidade com quantidade ${m.qtd}`)
    if (indice === 0) {
      if (!ehEntrada(m.tipo)) problemas.push(`${onde}: o primeiro movimento não é uma entrada`)
    } else {
      if (ehEntrada(m.tipo)) problemas.push(`${onde}: entrada de uma unidade que já existe`)
      if (m.condicaoDe !== estado.condicao) {
        problemas.push(
          `${onde}: condição de origem ${m.condicaoDe ?? 'vazia'} difere de ${estado.condicao}`,
        )
      }
      if (m.statusDe !== estado.status) {
        problemas.push(
          `${onde}: status de origem ${m.statusDe ?? 'vazio'} difere de ${estado.status}`,
        )
      }
      if (m.localDeId !== estado.localId) {
        problemas.push(`${onde}: local de origem difere do local anterior`)
      }
      if (m.tipo === 'RETORNO' && m.statusDe === 'EM_USO') estado.usos += 1
    }
    if (m.tipo === 'MUDANCA_CONDICAO' || m.tipo === 'RESTAURACAO') {
      estado.usosNaUltimaAvaliacao = estado.usos
    }
    estado.condicao = m.condicaoPara
    estado.status = m.statusPara
    estado.localId = m.localParaId
  })
  return estado
}

/** Chave de um balde de `Saldo`: "variante|condicao|local". */
export function chaveSaldo(varianteId: string, condicao: Condicao, localId: string): string {
  return `${varianteId}|${condicao}|${localId}`
}

/** Chave de um balde de `SaldoFora`: "variante|condicao|status". */
export function chaveFora(varianteId: string, condicao: Condicao, status: StatusUnidade): string {
  return `${varianteId}|${condicao}|${status}`
}

type Balde = { mapa: 'saldos' | 'fora'; chave: string }

function baldeDe(
  varianteId: string,
  condicao: Condicao,
  status: StatusUnidade,
  localId: string | null,
): Balde | null {
  if (statusTemLocal(status)) {
    return localId === null
      ? null
      : { mapa: 'saldos', chave: chaveSaldo(varianteId, condicao, localId) }
  }
  if (status === 'EM_USO' || status === 'HIGIENIZACAO' || status === 'MANUTENCAO') {
    return { mapa: 'fora', chave: chaveFora(varianteId, condicao, status) }
  }
  return null
}

/**
 * Soma destino menos origem por balde, só dos movimentos sem unidade (peças por quantidade).
 * Baldes que terminam em zero ficam de fora do resultado. Acusa balde que ficou negativo em algum
 * ponto da história, mesmo que tenha voltado a ficar positivo.
 */
export function reconstruirSaldos(movimentos: readonly MovimentoDoLivro[]): {
  saldos: Map<string, number>
  fora: Map<string, number>
  problemas: string[]
} {
  const mapas = { saldos: new Map<string, number>(), fora: new Map<string, number>() }
  const problemas: string[] = []
  const ordenados = movimentos.filter((m) => m.unidadeId === null).sort((a, b) => a.seq - b.seq)

  const somar = (balde: Balde | null, delta: number, m: MovimentoDoLivro): void => {
    if (balde === null) return
    const mapa = mapas[balde.mapa]
    const novo = (mapa.get(balde.chave) ?? 0) + delta
    mapa.set(balde.chave, novo)
    if (novo < 0) {
      problemas.push(
        `movimento ${m.seq} (${m.tipo}): o balde ${balde.chave} ficou negativo (${novo})`,
      )
    }
  }

  for (const m of ordenados) {
    if (m.statusDe !== null && m.condicaoDe !== null) {
      somar(baldeDe(m.varianteId, m.condicaoDe, m.statusDe, m.localDeId), -m.qtd, m)
    }
    somar(baldeDe(m.varianteId, m.condicaoPara, m.statusPara, m.localParaId), m.qtd, m)
  }
  for (const mapa of [mapas.saldos, mapas.fora]) {
    for (const [chave, qtd] of mapa) {
      if (qtd === 0) mapa.delete(chave)
    }
  }
  return { saldos: mapas.saldos, fora: mapas.fora, problemas }
}
