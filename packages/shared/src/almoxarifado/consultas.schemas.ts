import { z } from 'zod'

export const resumoAlmoxarifadoSchema = z.object({
  locais: z.number().int(),
  fornecedores: z.number().int(),
  lotes: z.number().int(),
  /** Unidades que ainda estão no acervo (as baixadas ficam de fora). */
  unidades: z.number().int(),
  pecasEmSaldo: z.number().int(),
  reavaliacoesPendentes: z.number().int(),
})
export type ResumoAlmoxarifado = z.infer<typeof resumoAlmoxarifadoSchema>

export const buscaAlmoxarifadoSchema = z.object({
  unidades: z.array(z.object({ id: z.uuid(), codigo: z.string(), rotulo: z.string() })),
  locais: z.array(z.object({ id: z.uuid(), caminho: z.string() })),
})
export type BuscaAlmoxarifado = z.infer<typeof buscaAlmoxarifadoSchema>

/** Busca global: de 2 a 40 caracteres, sem os espaços das pontas. */
export const buscaAlmoxarifadoQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(2, { error: 'Digite pelo menos 2 caracteres' })
    .max(40, { error: 'Digite no máximo 40 caracteres' }),
})
export type BuscaAlmoxarifadoQuery = z.infer<typeof buscaAlmoxarifadoQuerySchema>
