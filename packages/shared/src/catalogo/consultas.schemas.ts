import { z } from 'zod'

export const resumoCatalogoSchema = z.object({
  grades: z.number().int(),
  tipos: z.number().int(),
  modelos: z.number().int(),
  variantes: z.number().int(),
  kits: z.number().int(),
})
export type ResumoCatalogo = z.infer<typeof resumoCatalogoSchema>

export const buscaCatalogoQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(2, { error: 'Digite pelo menos 2 caracteres' })
    .max(60, { error: 'Use no máximo 60 caracteres' }),
})

export const buscaCatalogoSchema = z.object({
  tipos: z.array(z.object({ id: z.uuid(), nome: z.string() })),
  modelos: z.array(z.object({ id: z.uuid(), nome: z.string(), tipo: z.string() })),
  variantes: z.array(z.object({ id: z.uuid(), rotulo: z.string(), modeloId: z.uuid() })),
  kits: z.array(z.object({ id: z.uuid(), nome: z.string() })),
})
export type BuscaCatalogo = z.infer<typeof buscaCatalogoSchema>

export const coresSchema = z.object({ data: z.array(z.string()) })
export type Cores = z.infer<typeof coresSchema>

export const coresQuerySchema = z.object({ q: z.string().default('') })
