import { z } from 'zod'
import { booleanoDeQuerySchema, listQuerySchema } from '../comum/listagem'
import { textoOpcionalSchema, textoSchema } from '../comum/texto'

const nomeFornecedorSchema = textoSchema({
  min: 2,
  max: 80,
  vazio: 'Informe o nome do fornecedor',
  longo: 'O nome deve ter no máximo 80 caracteres',
})
const contatoSchema = textoOpcionalSchema(200, 'O contato deve ter no máximo 200 caracteres')

export const criarFornecedorSchema = z.object({
  nome: nomeFornecedorSchema,
  contato: contatoSchema,
})
export type CriarFornecedorInput = z.infer<typeof criarFornecedorSchema>

export const atualizarFornecedorSchema = z
  .object({ nome: nomeFornecedorSchema, contato: contatoSchema, ativo: z.boolean() })
  .partial()
export type AtualizarFornecedorInput = z.infer<typeof atualizarFornecedorSchema>

export const fornecedorSchema = z.object({
  id: z.uuid(),
  nome: z.string(),
  contato: z.string().nullable(),
  ativo: z.boolean(),
  totalLotes: z.number().int(),
  criadoEm: z.iso.datetime(),
})
export type Fornecedor = z.infer<typeof fornecedorSchema>

export const ORDENACAO_FORNECEDORES = ['nome', 'criadoEm'] as const

export const listarFornecedoresQuerySchema = listQuerySchema.extend({
  sort: z.enum(ORDENACAO_FORNECEDORES).optional(),
  ativo: booleanoDeQuerySchema.optional(),
})
export type ListarFornecedoresQuery = z.infer<typeof listarFornecedoresQuerySchema>
