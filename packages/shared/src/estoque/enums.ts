import { z } from 'zod'
import { RECORTES, type Recorte } from './montaveis'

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

/** Estados da contagem (§2.2 do plano da F3). `APROVADA` e `CANCELADA` são terminais. */
export const STATUS_CONTAGEM = ['ABERTA', 'EM_REVISAO', 'APROVADA', 'CANCELADA'] as const
export const statusContagemSchema = z.enum(STATUS_CONTAGEM, { error: 'Status inválido' })
export type StatusContagem = z.infer<typeof statusContagemSchema>

export const ROTULO_STATUS_CONTAGEM: Record<StatusContagem, string> = {
  ABERTA: 'Aberta',
  EM_REVISAO: 'Em revisão',
  APROVADA: 'Aprovada',
  CANCELADA: 'Cancelada',
}

export const recorteSchema = z.enum(RECORTES, { error: 'Recorte inválido' })

export const ROTULO_RECORTE: Record<Recorte, string> = {
  AGORA: 'Em estoque agora',
  ACERVO: 'Acervo apto total',
}

export const DESCRICAO_RECORTE: Record<Recorte, string> = {
  AGORA: 'Só peças disponíveis no almoxarifado.',
  ACERVO: 'Inclui peças separadas, em uso e em higienização; não conta as em manutenção.',
}
