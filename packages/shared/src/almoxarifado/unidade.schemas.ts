import { z } from 'zod'
import { condicaoSchema } from '../catalogo/enums'
import { booleanoDeQuerySchema, listQuerySchema } from '../comum/listagem'
import { normalizarCodigo } from './codigo'
import { statusUnidadeSchema, tipoLoteSchema } from './enums'

export const varianteDoEstoqueSchema = z.object({
  id: z.uuid(),
  cor: z.string(),
  rotulo: z.string(),
  modelo: z.object({ id: z.uuid(), nome: z.string() }),
  tipoPeca: z.object({ id: z.uuid(), nome: z.string() }),
  tamanho: z.object({ id: z.uuid(), rotulo: z.string() }),
})
export type VarianteDoEstoque = z.infer<typeof varianteDoEstoqueSchema>

/** Local com o caminho já montado ("Sala do acervo > Arara A"). */
export const localRefSchema = z.object({ id: z.uuid(), caminho: z.string() })
export type LocalRef = z.infer<typeof localRefSchema>

export const unidadeResumoSchema = z.object({
  id: z.uuid(),
  codigo: z.string(),
  condicao: condicaoSchema,
  status: statusUnidadeSchema,
  usos: z.number().int(),
  local: localRefSchema.nullable(),
  variante: varianteDoEstoqueSchema,
  reavaliacao: z.object({ pendente: z.boolean(), limiar: z.number().int().nullable() }),
  adquiridaEm: z.string(),
  atualizadoEm: z.iso.datetime(),
})
export type UnidadeResumo = z.infer<typeof unidadeResumoSchema>

export const unidadeSchema = unidadeResumoSchema.extend({
  usosNaUltimaAvaliacao: z.number().int(),
  limiaresReavaliacao: z.array(z.number().int()),
  totalMovimentos: z.number().int(),
  totalFotos: z.number().int(),
  /** Ausente para o atendente. */
  custo: z.number().int().nullable().optional(),
  /** Ausente para o atendente. */
  lote: z
    .object({ id: z.uuid(), numero: z.number().int(), tipo: tipoLoteSchema, data: z.string() })
    .nullable()
    .optional(),
})
export type Unidade = z.infer<typeof unidadeSchema>

export const ORDENACAO_UNIDADES = [
  'codigo',
  'modelo',
  'condicao',
  'status',
  'usos',
  'adquiridaEm',
  'atualizadoEm',
] as const

export const MAX_CODIGOS_NA_CONSULTA = 100

/** Códigos de `?codigos=` separados por vírgula, normalizados e sem vazios. */
export function separarCodigosDaConsulta(texto: string): string[] {
  return texto
    .split(',')
    .map(normalizarCodigo)
    .filter((codigo) => codigo !== '')
}

export const listarUnidadesQuerySchema = listQuerySchema.extend({
  sort: z.enum(ORDENACAO_UNIDADES).optional(),
  tipoPecaId: z.uuid().optional(),
  modeloId: z.uuid().optional(),
  tamanhoId: z.uuid().optional(),
  cor: z.string().max(40).optional(),
  condicao: condicaoSchema.optional(),
  status: statusUnidadeSchema.optional(),
  localId: z.uuid().optional(),
  loteId: z.uuid().optional(),
  reavaliacao: booleanoDeQuerySchema.optional(),
  codigos: z
    .string()
    .max(2500)
    .refine((texto) => separarCodigosDaConsulta(texto).length <= MAX_CODIGOS_NA_CONSULTA, {
      error: `No máximo ${MAX_CODIGOS_NA_CONSULTA} códigos por consulta`,
    })
    .optional(),
})
export type ListarUnidadesQuery = z.infer<typeof listarUnidadesQuerySchema>
