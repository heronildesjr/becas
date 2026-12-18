import type { Rastreio } from '@becas/shared'

/** Como a peça é controlada, em palavras do almoxarife (o shared diz "Unitário"). */
export const ROTULO_CONTROLE: Record<Rastreio, string> = {
  UNITARIO: 'Por unidade',
  QUANTIDADE: 'Por quantidade',
}

export function pluralizar(n: number, singular: string, plural: string): string {
  return `${n} ${n === 1 ? singular : plural}`
}
