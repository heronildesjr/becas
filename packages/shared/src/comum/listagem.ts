import { z } from 'zod'

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().default(''),
  sort: z.string().optional(),
  order: z.enum(['asc', 'desc']).default('asc'),
})
export type ListQuery = z.infer<typeof listQuerySchema>

export const metaPaginacaoSchema = z.object({
  page: z.number().int(),
  pageSize: z.number().int(),
  total: z.number().int(),
  totalPages: z.number().int(),
})

export function paginadoSchema<T extends z.ZodType>(item: T) {
  return z.object({ data: z.array(item), meta: metaPaginacaoSchema })
}

export type Paginado<T> = {
  data: T[]
  meta: { page: number; pageSize: number; total: number; totalPages: number }
}

/** Filtro booleano vindo da query string ('true' ou 'false'). */
export const booleanoDeQuerySchema = z
  .enum(['true', 'false'])
  .transform((valor) => valor === 'true')
