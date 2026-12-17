import { z } from 'zod'
import { papelEquipeSchema } from './papeis'

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'E-mail inválido' }))

export const senhaSchema = z
  .string()
  .min(10, { error: 'A senha deve ter pelo menos 10 caracteres' })
  .max(128, { error: 'A senha deve ter no máximo 128 caracteres' })

export const loginSchema = z.object({
  email: emailSchema,
  senha: z.string().min(1, { error: 'Informe a senha' }),
})
export type LoginInput = z.infer<typeof loginSchema>

export const alterarSenhaSchema = z.object({
  senhaAtual: z.string().min(1, { error: 'Informe a senha atual' }),
  novaSenha: senhaSchema,
})
export type AlterarSenhaInput = z.infer<typeof alterarSenhaSchema>

export const usuarioSessaoSchema = z.object({
  id: z.uuid(),
  nome: z.string(),
  email: z.string(),
  papel: papelEquipeSchema,
})
export type UsuarioSessao = z.infer<typeof usuarioSessaoSchema>

export const respostaSessaoSchema = z.object({
  accessToken: z.string(),
  usuario: usuarioSessaoSchema,
})
export type RespostaSessao = z.infer<typeof respostaSessaoSchema>
