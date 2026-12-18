import type { PapelEquipe, UnidadeResumo } from '@becas/shared'
import { acoesDaUnidade } from './acoes-unidade'
import { pluralizar } from './rotulos'

/** "Passou de 10 usos"; sem limiar conhecido, só "Aguarda reavaliação". */
export function descreverLimiar(limiar: number | null): string {
  return limiar === null ? 'Aguarda reavaliação' : `Passou de ${pluralizar(limiar, 'uso', 'usos')}`
}

/** Frase da contagem no menu e no cabeçalho: "3 peças esperando", "Nenhuma peça esperando". */
export function descreverPendentes(total: number): string {
  if (total === 0) return 'Nenhuma peça esperando reavaliação'
  return `${pluralizar(total, 'peça esperando', 'peças esperando')} reavaliação`
}

/** Texto lido por leitor de tela para o item do menu: "Reavaliação, 3 pendentes". */
export function nomeDoItemComContagem(rotulo: string, total: number): string {
  if (total === 0) return rotulo
  return `${rotulo}, ${pluralizar(total, 'pendente', 'pendentes')}`
}

/** O que deixa de ser mostrado quando é "99+": o número de verdade vai no nome acessível. */
export function contagemCurta(total: number): string {
  return total > 99 ? '99+' : String(total)
}

/**
 * Para onde o foco vai quando a linha reavaliada sai da fila: a seguinte; no fim da lista, a
 * anterior; sem mais ninguém, `null` (a tela leva o foco ao conteúdo).
 */
export function vizinhoNaFila(
  fila: readonly Pick<UnidadeResumo, 'id'>[],
  id: string,
): string | null {
  const i = fila.findIndex((u) => u.id === id)
  if (i < 0) return null
  return fila[i + 1]?.id ?? fila[i - 1]?.id ?? null
}

/**
 * A reavaliação é uma mudança de condição, e a peça só aceita uma quando está no almoxarifado,
 * na higienização ou na manutenção. Em uso ou separada, ela espera voltar.
 */
export function podeReavaliar(
  unidade: Pick<UnidadeResumo, 'condicao' | 'status' | 'local' | 'reavaliacao'>,
  papel: PapelEquipe | undefined,
): boolean {
  return acoesDaUnidade(unidade, papel).some((a) => a.tipo === 'MUDANCA_CONDICAO')
}

export const TEXTO_REAVALIAR_DEPOIS = 'Reavalie quando a peça voltar'
