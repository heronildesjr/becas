import type { PapelEquipe } from '../auth/papeis'

export type RecursoCatalogo = 'grades' | 'tipos' | 'modelos' | 'variantes' | 'kits'

/** Quem escreve em cada recurso do catálogo. Todos os papéis leem. */
export const ESCRITA_CATALOGO = {
  grades: ['ADMIN'],
  tipos: ['ADMIN'],
  kits: ['ADMIN'],
  modelos: ['ADMIN', 'ALMOXARIFE'],
  variantes: ['ADMIN', 'ALMOXARIFE'],
} as const satisfies Record<RecursoCatalogo, readonly PapelEquipe[]>

export function podeEscreverCatalogo(papel: PapelEquipe, recurso: RecursoCatalogo): boolean {
  const permitidos: readonly PapelEquipe[] = ESCRITA_CATALOGO[recurso]
  return permitidos.includes(papel)
}
