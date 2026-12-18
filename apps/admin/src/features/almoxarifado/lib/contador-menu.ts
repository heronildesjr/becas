import { pluralizar } from './rotulos'

/** Texto lido por leitor de tela para o item do menu: "Reavaliação, 3 pendentes". */
export function nomeDoItemComContagem(rotulo: string, total: number): string {
  if (total === 0) return rotulo
  return `${rotulo}, ${pluralizar(total, 'pendente', 'pendentes')}`
}

/** O que deixa de ser mostrado quando é "99+": o número de verdade vai no nome acessível. */
export function contagemCurta(total: number): string {
  return total > 99 ? '99+' : String(total)
}
