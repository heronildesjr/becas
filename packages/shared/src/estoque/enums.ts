import { z } from 'zod'

/** Situação de um item da contagem depois da classificação (§2.4 do plano da F3). */
export const SITUACOES_ITEM = ['OK', 'FALTA', 'SOBRA', 'LOCAL', 'PENDENCIA', 'ALTERADO'] as const
export const situacaoItemSchema = z.enum(SITUACOES_ITEM, { error: 'Situação inválida' })
export type SituacaoItem = z.infer<typeof situacaoItemSchema>

export const ROTULO_SITUACAO_ITEM: Record<SituacaoItem, string> = {
  OK: 'Confere',
  FALTA: 'Falta',
  SOBRA: 'Sobra',
  LOCAL: 'Local diferente',
  PENDENCIA: 'Pendência',
  ALTERADO: 'Mudou durante a contagem',
}

/** Item que estava no retrato da abertura ou que apareceu na contagem. */
export const ORIGENS_ITEM_CONTAGEM = ['ESPERADO', 'ENCONTRADO'] as const
export const origemItemContagemSchema = z.enum(ORIGENS_ITEM_CONTAGEM)
export type OrigemItemContagem = z.infer<typeof origemItemContagemSchema>

export const ROTULO_ORIGEM_ITEM: Record<OrigemItemContagem, string> = {
  ESPERADO: 'Esperado',
  ENCONTRADO: 'Encontrado',
}
