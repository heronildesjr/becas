import { z } from 'zod'
import { emailSchema, senhaSchema } from '../auth/auth.schemas'
import { papelEquipeSchema } from '../auth/papeis'
import { listQuerySchema } from '../comum/listagem'

export const usuarioSchema = z.object({
  id: z.uuid(),
  nome: z.string(),
  email: z.string(),
  papel: papelEquipeSchema,
  ativo: z.boolean(),
  ultimoLoginEm: z.iso.datetime().nullable(),
  criadoEm: z.iso.datetime(),
})
export type Usuario = z.infer<typeof usuarioSchema>

const nomeSchema = z
  .string()
  .trim()
  .min(2, { error: 'Informe o nome' })
  .max(120, { error: 'O nome deve ter no máximo 120 caracteres' })

export const criarUsuarioSchema = z.object({
  nome: nomeSchema,
  email: emailSchema,
  papel: papelEquipeSchema,
  senha: senhaSchema,
})
export type CriarUsuarioInput = z.infer<typeof criarUsuarioSchema>

export const atualizarUsuarioSchema = z
  .object({
    nome: nomeSchema,
    papel: papelEquipeSchema,
    ativo: z.boolean(),
  })
  .partial()
export type AtualizarUsuarioInput = z.infer<typeof atualizarUsuarioSchema>

export const redefinirSenhaSchema = z.object({ novaSenha: senhaSchema })
export type RedefinirSenhaInput = z.infer<typeof redefinirSenhaSchema>

export const ORDENACAO_USUARIOS = ['nome', 'email', 'papel', 'criadoEm'] as const

export const listarUsuariosQuerySchema = listQuerySchema.extend({
  sort: z.enum(ORDENACAO_USUARIOS).optional(),
  papel: papelEquipeSchema.optional(),
  ativo: z
    .enum(['true', 'false'])
    .transform((valor) => valor === 'true')
    .optional(),
})
export type ListarUsuariosQuery = z.infer<typeof listarUsuariosQuerySchema>
