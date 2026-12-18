import { pluralizar } from './rotulos'

/** O que o número do item conta, por extenso, no singular e no plural. */
export type SentidoDoContador = readonly [singular: string, plural: string]

const PENDENTES: SentidoDoContador = ['pendente', 'pendentes']

/** O que cada contador do menu conta, para o nome acessível não dizer "pendentes" de tudo. */
export const SENTIDO_DO_CONTADOR = {
  reavaliacoes: PENDENTES,
  alertas: ['abaixo do mínimo', 'abaixo do mínimo'],
} as const satisfies Record<string, SentidoDoContador>

/** Texto lido por leitor de tela para o item do menu: "Reavaliação, 3 pendentes". */
export function nomeDoItemComContagem(
  rotulo: string,
  total: number,
  sentido: SentidoDoContador = PENDENTES,
): string {
  if (total === 0) return rotulo
  return `${rotulo}, ${pluralizar(total, sentido[0], sentido[1])}`
}

/** O que deixa de ser mostrado quando é "99+": o número de verdade vai no nome acessível. */
export function contagemCurta(total: number): string {
  return total > 99 ? '99+' : String(total)
}
