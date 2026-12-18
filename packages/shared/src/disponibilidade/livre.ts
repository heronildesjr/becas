import { CONDICOES, type Condicao } from '../catalogo/enums'
import { indiceCondicao } from '../catalogo/condicao'
import { diasDoPeriodo, type PeriodoDeBloqueio } from './periodo'

/**
 * Quanto ainda cabe de uma variante, por nível de condição (D-128).
 *
 * Quem exige `SEMINOVA` só usa peças `NOVA` e `SEMINOVA`: as exigências formam conjuntos
 * aninhados. Pelo teorema de Hall, as reservas cabem se para todo nível `l` vale
 * `R(≥l) <= U(≥l)`, com `U(≥l)` as peças em `l` ou melhor e `R(≥l)` as reservas que exigem `l` ou
 * mais. Uma demanda nova que exige `L` entra em `R(≥l)` para todo `l` de `L` até o pior nível, por
 * isso cabe até `min sobre esses l de (U(≥l) − R(≥l))`. É exato, não o pior caso.
 */

/** Peças por condição exata (as que faltam valem 0). */
export type PecasPorCondicao = Partial<Record<Condicao, number>>

export interface Exigencia {
  condicaoMinima: Condicao
  qtd: number
}

export interface ReservaNoPeriodo extends Exigencia, PeriodoDeBloqueio {}

/** Livre para uma demanda nova em cada nível de exigência. Nunca negativo (overbooking dá 0). */
export function livrePorNivel(
  capacidade: PecasPorCondicao,
  reservas: readonly Exigencia[],
): Record<Condicao, number> {
  const reservadoPorNivel = CONDICOES.map(() => 0)
  for (const r of reservas) {
    const i = indiceCondicao(r.condicaoMinima)
    reservadoPorNivel[i] = (reservadoPorNivel[i] ?? 0) + r.qtd
  }
  // folga[l] = U(≥l) − R(≥l), acumulando do melhor nível para o pior
  const folga: number[] = []
  let pecas = 0
  let reservado = 0
  CONDICOES.forEach((condicao, i) => {
    pecas += capacidade[condicao] ?? 0
    reservado += reservadoPorNivel[i] ?? 0
    folga.push(pecas - reservado)
  })
  // livre(L) = min(folga[l]) para l de L até o pior: mínimo corrido do pior para o melhor
  const livre = {} as Record<Condicao, number>
  let minimo = Number.POSITIVE_INFINITY
  for (let i = CONDICOES.length - 1; i >= 0; i -= 1) {
    minimo = Math.min(minimo, folga[i] ?? 0)
    const condicao = CONDICOES[i]
    if (condicao !== undefined) livre[condicao] = Math.max(0, minimo)
  }
  return livre
}

/**
 * Peças livres por condição exata, coerentes com `livrePorNivel`: somar as condições que atendem
 * uma exigência `L` dá `livre(L)`. Serve ao cálculo de montáveis numa data, que conta peças por
 * condição.
 */
export function decomporLivre(livre: Record<Condicao, number>): Record<Condicao, number> {
  const exato = {} as Record<Condicao, number>
  let anterior = 0
  for (const condicao of CONDICOES) {
    const valor = livre[condicao]
    exato[condicao] = Math.max(0, valor - anterior)
    anterior = Math.max(anterior, valor)
  }
  return exato
}

/** As reservas que bloqueiam o dia. */
export function reservasDoDia<T extends PeriodoDeBloqueio>(
  reservas: readonly T[],
  dia: string,
): T[] {
  return reservas.filter((r) => r.inicio <= dia && dia <= r.fim)
}

/** Livre para a exigência `minima` em cada dia do período. */
export function livrePorDia(
  capacidade: PecasPorCondicao,
  reservas: readonly ReservaNoPeriodo[],
  minima: Condicao,
  periodo: PeriodoDeBloqueio,
): { data: string; livre: number }[] {
  return diasDoPeriodo(periodo.inicio, periodo.fim).map((data) => ({
    data,
    livre: livrePorNivel(capacidade, reservasDoDia(reservas, data))[minima],
  }))
}

export interface AvaliacaoDemanda {
  cabe: boolean
  /** O menor livre do período para a exigência pedida. */
  livre: number
  /** O primeiro dia em que não cabe; nulo quando cabe. */
  diaFalta: string | null
}

/** A demanda cabe em todos os dias do seu período (RN-04)? */
export function avaliarDemanda(
  capacidade: PecasPorCondicao,
  reservas: readonly ReservaNoPeriodo[],
  demanda: ReservaNoPeriodo,
): AvaliacaoDemanda {
  let livre = Number.POSITIVE_INFINITY
  let diaFalta: string | null = null
  for (const dia of livrePorDia(capacidade, reservas, demanda.condicaoMinima, demanda)) {
    livre = Math.min(livre, dia.livre)
    if (diaFalta === null && dia.livre < demanda.qtd) diaFalta = dia.data
  }
  return { cabe: diaFalta === null, livre: Number.isFinite(livre) ? livre : 0, diaFalta }
}
