import { z } from 'zod'

const booleanoTexto = z.enum(['true', 'false']).transform((valor) => valor === 'true')

const envBaseSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4710),
  API_HOST: z.string().min(1).optional(),
  DATABASE_URL: z.string().min(1, { error: 'DATABASE_URL é obrigatória' }),
  JWT_EQUIPE_SECRET: z
    .string()
    .min(32, { error: 'JWT_EQUIPE_SECRET deve ter pelo menos 32 caracteres' }),
  JWT_EQUIPE_ACCESS_TTL: z
    .string()
    .regex(/^\d+[smhd]$/, {
      error: 'JWT_EQUIPE_ACCESS_TTL deve ser um número seguido de s, m, h ou d (ex.: 15m)',
    })
    .default('15m'),
  REFRESH_TTL_DIAS: z.coerce.number().int().min(1).max(90).default(14),
  COOKIE_SECURE: booleanoTexto.optional(),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
})

const envValidoSchema = envBaseSchema.refine(
  (env) => env.NODE_ENV !== 'production' || env.TRUST_PROXY >= 1,
  {
    path: ['TRUST_PROXY'],
    error: 'TRUST_PROXY deve ser 1 ou mais em produção (a API fica atrás do proxy)',
  },
)

export const envSchema = envValidoSchema.transform((env) => ({
  ...env,
  // sem configuração explícita: loopback em desenvolvimento, todas as interfaces em produção
  // (na produção a API roda em container atrás do proxy)
  API_HOST: env.API_HOST ?? (env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1'),
  COOKIE_SECURE: env.COOKIE_SECURE ?? env.NODE_ENV === 'production',
}))

export type Env = z.output<typeof envSchema>

export function validarEnv(bruto: Record<string, unknown>): Env {
  const resultado = envSchema.safeParse(bruto)
  if (!resultado.success) {
    const problemas = resultado.error.issues
      .map((problema) => `${problema.path.join('.') || 'env'}: ${problema.message}`)
      .join('; ')
    throw new Error(`Configuração inválida: ${problemas}`)
  }
  return resultado.data
}
