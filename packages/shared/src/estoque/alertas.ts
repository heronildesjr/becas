import { z } from 'zod'
import { varianteDoEstoqueSchema } from '../almoxarifado/unidade.schemas'
import { condicaoAtende } from '../catalogo/condicao'
import type { Condicao } from '../catalogo/enums'
import { listQuerySchema } from '../comum/listagem'
import { STATUS_DO_RECORTE, type LinhaEstoque } from './montaveis'

/**
 * Estoque mínimo por variante (RA-07, D-098, D-099). O alerta mede as peças aptas pela condição
 * mínima de locação do tipo no recorte `ACERVO`; a tela mostra também o `AGORA`.
 */

export const SITUACOES_MINIMO = ['ZERADO', 'ABAIXO', 'OK'] as const
export const situacaoMinimoSchema = z.enum(SITUACOES_MINIMO)
export type SituacaoMinimo = z.infer<typeof situacaoMinimoSchema>

export const ROTULO_SITUACAO_MINIMO: Record<SituacaoMinimo, string> = {
  ZERADO: 'Zerado',
  ABAIXO: 'Abaixo do mínimo',
  OK: 'No mínimo',
}

export interface AptasParaMinimo {
  aptasAcervo: number
  aptasAgora: number
}

/** Peças aptas das linhas de uma variante, nos dois recortes. */
export function aptasParaMinimo(
  linhas: readonly Pick<LinhaEstoque, 'condicao' | 'status' | 'qtd'>[],
  condicaoMinTipo: Condicao,
): AptasParaMinimo {
  let aptasAcervo = 0
  let aptasAgora = 0
  for (const linha of linhas) {
    if (linha.qtd <= 0 || !condicaoAtende(linha.condicao, condicaoMinTipo)) continue
    if (STATUS_DO_RECORTE.ACERVO.includes(linha.status)) aptasAcervo += linha.qtd
    if (STATUS_DO_RECORTE.AGORA.includes(linha.status)) aptasAgora += linha.qtd
  }
  return { aptasAcervo, aptasAgora }
}

/** `ZERADO` só com mínimo acima de zero e nenhuma apta; mínimo zero nunca alerta. */
export function situacaoDoMinimo(aptas: number, minimo: number): SituacaoMinimo {
  if (minimo <= 0 || aptas >= minimo) return 'OK'
  return aptas <= 0 ? 'ZERADO' : 'ABAIXO'
}

/** Quantas peças aptas faltam para o mínimo; nunca negativo. */
export function faltaParaMinimo(aptas: number, minimo: number): number {
  return Math.max(0, minimo - aptas)
}

/** Limite do estoque mínimo por variante (o mesmo CHECK do banco). */
export const MAX_ESTOQUE_MINIMO = 100_000

/** Uma variante abaixo do mínimo (`GET /api/estoque/alertas`). */
export const alertaMinimoSchema = z.object({
  variante: varianteDoEstoqueSchema,
  minimo: z.number().int(),
  aptasAcervo: z.number().int(),
  aptasAgora: z.number().int(),
  /** `minimo - aptasAcervo`. */
  falta: z.number().int(),
  situacao: situacaoMinimoSchema,
})
export type AlertaMinimo = z.infer<typeof alertaMinimoSchema>

export const listarAlertasQuerySchema = listQuerySchema.extend({
  tipoPecaId: z.uuid().optional(),
})
export type ListarAlertasQuery = z.infer<typeof listarAlertasQuerySchema>
