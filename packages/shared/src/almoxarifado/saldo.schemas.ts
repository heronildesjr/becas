import { z } from 'zod'
import { condicaoSchema } from '../catalogo/enums'
import { booleanoDeQuerySchema, listQuerySchema } from '../comum/listagem'
import { statusUnidadeSchema } from './enums'
import { localRefSchema, varianteDoEstoqueSchema } from './unidade.schemas'

export const saldoDaVarianteSchema = z.object({
  variante: varianteDoEstoqueSchema,
  /** Soma do que está disponível em algum local. */
  emEstoque: z.number().int(),
  porCondicao: z.record(condicaoSchema, z.number().int()),
  fora: z.object({
    EM_USO: z.number().int(),
    HIGIENIZACAO: z.number().int(),
    MANUTENCAO: z.number().int(),
  }),
  /** Quantos locais têm esta variante. */
  locais: z.number().int(),
})
export type SaldoDaVariante = z.infer<typeof saldoDaVarianteSchema>

/** Só linhas com `qtd > 0`. */
export const saldoDetalheSchema = z.object({
  variante: varianteDoEstoqueSchema,
  emEstoque: z.array(
    z.object({ condicao: condicaoSchema, local: localRefSchema, qtd: z.number().int() }),
  ),
  fora: z.array(
    z.object({ condicao: condicaoSchema, status: statusUnidadeSchema, qtd: z.number().int() }),
  ),
})
export type SaldoDetalhe = z.infer<typeof saldoDetalheSchema>

export const ORDENACAO_SALDOS = ['modelo', 'tamanho', 'cor'] as const

export const listarSaldosQuerySchema = listQuerySchema.extend({
  sort: z.enum(ORDENACAO_SALDOS).optional(),
  tipoPecaId: z.uuid().optional(),
  modeloId: z.uuid().optional(),
  localId: z.uuid().optional(),
  comSaldo: booleanoDeQuerySchema.optional(),
})
export type ListarSaldosQuery = z.infer<typeof listarSaldosQuerySchema>
