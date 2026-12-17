import { z } from 'zod'
import type { TipoMovimento } from './enums'

export const TIPOS_FOTO = ['image/jpeg', 'image/png', 'image/webp'] as const
export const tipoFotoSchema = z.enum(TIPOS_FOTO)
export type TipoFoto = z.infer<typeof tipoFotoSchema>

export const MAX_BYTES_FOTO = 2 * 1024 * 1024
export const MAX_FOTOS_POR_MOVIMENTO = 3
export const LADO_MAXIMO_FOTO_PX = 1600

/** Os movimentos que aceitam fotos. */
export const TIPOS_COM_FOTO: readonly TipoMovimento[] = [
  'MUDANCA_CONDICAO',
  'RESTAURACAO',
  'ENVIO_MANUTENCAO',
  'BAIXA',
]

export const fotoEnviadaSchema = z.object({
  id: z.uuid(),
  url: z.string(),
  tipoMime: tipoFotoSchema,
  tamanhoBytes: z.number().int(),
})
export type FotoEnviada = z.infer<typeof fotoEnviadaSchema>
