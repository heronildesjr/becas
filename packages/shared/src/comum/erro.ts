import { z } from 'zod'

export const CODIGOS_ERRO = [
  'VALIDACAO',
  'CREDENCIAIS_INVALIDAS',
  'NAO_AUTENTICADO',
  'SEM_PERMISSAO',
  'NAO_ENCONTRADO',
  'CONFLITO',
  'REFRESH_REPETIDO',
  'MUITAS_TENTATIVAS',
  'ERRO_INTERNO',
] as const

export const codigoErroSchema = z.enum(CODIGOS_ERRO)
export type CodigoErro = z.infer<typeof codigoErroSchema>

export const detalheErroSchema = z.object({
  path: z.string(),
  message: z.string(),
})
export type DetalheErro = z.infer<typeof detalheErroSchema>

export const erroApiSchema = z.object({
  statusCode: z.number().int(),
  code: codigoErroSchema,
  message: z.string(),
  details: z.array(detalheErroSchema).optional(),
})
export type ErroApi = z.infer<typeof erroApiSchema>
