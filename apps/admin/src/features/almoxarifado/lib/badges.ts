import type { Condicao, StatusUnidade } from '@becas/shared'

export type VarianteBadge = 'success' | 'info' | 'neutral' | 'warning' | 'destructive' | 'outline'

/** Uma variante por condição. O sinal é o texto do rótulo; a cor só reforça. */
export const VARIANTE_CONDICAO: Record<Condicao, VarianteBadge> = {
  NOVA: 'success',
  SEMINOVA: 'info',
  USADA: 'neutral',
  DESGASTADA: 'warning',
  INSERVIVEL: 'destructive',
}

export const VARIANTE_STATUS: Record<StatusUnidade, VarianteBadge> = {
  DISPONIVEL: 'success',
  SEPARADA: 'info',
  EM_USO: 'neutral',
  HIGIENIZACAO: 'outline',
  MANUTENCAO: 'warning',
  EXTRAVIADA: 'destructive',
  BAIXADA: 'outline',
}
