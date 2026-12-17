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
