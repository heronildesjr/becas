import { z } from 'zod'
import { booleanoDeQuerySchema, listQuerySchema } from '../comum/listagem'
import { textoOpcionalSchema, textoSchema } from '../comum/texto'
import { rastreioSchema } from './enums'

const nomeModeloSchema = textoSchema({
  min: 2,
  max: 80,
  vazio: 'Informe o nome do modelo',
  longo: 'O nome deve ter no máximo 80 caracteres',
})
const descricaoSchema = textoOpcionalSchema(500, 'A descrição deve ter no máximo 500 caracteres')

export const criarModeloSchema = z.object({
  tipoPecaId: z.uuid({ error: 'Escolha o tipo de peça' }),
  nome: nomeModeloSchema,
  descricao: descricaoSchema,
})
export type CriarModeloInput = z.infer<typeof criarModeloSchema>

export const atualizarModeloSchema = z
  .object({
    tipoPecaId: z.uuid(),
    nome: nomeModeloSchema,
    descricao: descricaoSchema,
    ativo: z.boolean(),
  })
  .partial()
export type AtualizarModeloInput = z.infer<typeof atualizarModeloSchema>

export const modeloSchema = z.object({
  id: z.uuid(),
  nome: z.string(),
  descricao: z.string().nullable(),
  ativo: z.boolean(),
  tipoPeca: z.object({
    id: z.uuid(),
    nome: z.string(),
    rastreio: rastreioSchema,
    ativo: z.boolean(),
    gradeId: z.uuid(),
  }),
  totalVariantes: z.number().int(),
  criadoEm: z.iso.datetime(),
})
export type Modelo = z.infer<typeof modeloSchema>

export const ORDENACAO_MODELOS = ['nome', 'tipo', 'criadoEm'] as const

export const listarModelosQuerySchema = listQuerySchema.extend({
  sort: z.enum(ORDENACAO_MODELOS).optional(),
  tipoPecaId: z.uuid().optional(),
  ativo: booleanoDeQuerySchema.optional(),
})
export type ListarModelosQuery = z.infer<typeof listarModelosQuerySchema>
