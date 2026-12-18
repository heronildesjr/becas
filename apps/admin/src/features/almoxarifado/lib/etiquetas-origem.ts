import {
  MAX_CODIGOS_NA_CONSULTA,
  separarCodigosDaConsulta,
  statusUnidadeSchema,
  type StatusUnidade,
} from '@becas/shared'
import { z } from 'zod'
import { LIMITE_DE_ETIQUETAS } from './etiquetas-layout'

/** De onde vêm as unidades a etiquetar: um lote, uma lista de códigos ou os filtros da própria tela. */
export type OrigemDeEtiquetas =
  | { tipo: 'lote'; loteId: string }
  | { tipo: 'codigos'; codigos: string[] }
  | { tipo: 'filtros'; tipoPecaId?: string; localId?: string; status?: StatusUnidade }

const uuid = z.uuid()

/** Nomes dos filtros da tela na URL (`useFiltrosUrl` pede constante de módulo). */
export const PADROES_DE_FILTRO_DE_ETIQUETAS = { tipoPecaId: '', localId: '', status: '' } as const

/**
 * Lê a origem da URL. Prioridade: `?loteId=` (só se for uuid), `?codigos=` (normalizados, sem
 * repetição, até 500), e por fim os filtros. Parâmetro inválido é ignorado, nunca vira consulta.
 */
export function lerOrigem(params: URLSearchParams): OrigemDeEtiquetas {
  const loteId = params.get('loteId') ?? ''
  if (uuid.safeParse(loteId).success) return { tipo: 'lote', loteId }
  const codigos = [...new Set(separarCodigosDaConsulta(params.get('codigos') ?? ''))].slice(
    0,
    LIMITE_DE_ETIQUETAS,
  )
  if (codigos.length > 0) return { tipo: 'codigos', codigos }
  const origem: OrigemDeEtiquetas = { tipo: 'filtros' }
  const tipoPecaId = params.get('tipoPecaId') ?? ''
  const localId = params.get('localId') ?? ''
  const status = statusUnidadeSchema.safeParse(params.get('status'))
  if (uuid.safeParse(tipoPecaId).success) origem.tipoPecaId = tipoPecaId
  if (uuid.safeParse(localId).success) origem.localId = localId
  if (status.success) origem.status = status.data
  return origem
}

/** Filtros sem nenhum critério não buscam nada (a tela pede para escolher antes). */
export function origemTemConsulta(origem: OrigemDeEtiquetas): boolean {
  if (origem.tipo !== 'filtros') return true
  return (
    origem.tipoPecaId !== undefined || origem.localId !== undefined || origem.status !== undefined
  )
}

/** Quebra a lista em blocos de até `tamanho` (a API aceita 100 códigos por consulta). */
export function emBlocos<T>(lista: readonly T[], tamanho: number = MAX_CODIGOS_NA_CONSULTA): T[][] {
  const blocos: T[][] = []
  for (let i = 0; i < lista.length; i += tamanho) blocos.push(lista.slice(i, i + tamanho))
  return blocos
}

/** Códigos pedidos que a API não devolveu (não existem ou estão baixados). */
export function codigosNaoEncontrados(
  pedidos: readonly string[],
  encontrados: readonly { codigo: string }[],
): string[] {
  const achados = new Set(encontrados.map((u) => u.codigo))
  return pedidos.filter((c) => !achados.has(c))
}

/** Chave estável da origem para a chave da consulta. */
export function chaveDaOrigem(origem: OrigemDeEtiquetas): string {
  return JSON.stringify(origem)
}
