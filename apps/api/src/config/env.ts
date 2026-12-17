import { createHmac } from 'node:crypto'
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
  // Armazenamento de fotos (MinIO ou compatível com S3). Em desenvolvimento e teste há padrões;
  // em produção endpoint e credenciais são obrigatórios.
  S3_ENDPOINT: z.string().min(1).optional(),
  S3_ACCESS_KEY: z.string().min(1).optional(),
  S3_SECRET_KEY: z.string().min(1).optional(),
  S3_REGION: z.string().min(1).default('us-east-1'),
  S3_BUCKET: z.string().min(1).default('becas'),
  S3_BUCKET_TEST: z.string().min(1).default('becas-test'),
  // Credenciais do MinIO de desenvolvimento: servem de padrão para S3_ACCESS_KEY e S3_SECRET_KEY
  MINIO_ROOT_USER: z.string().min(1).optional(),
  MINIO_ROOT_PASSWORD: z.string().min(1).optional(),
  // Segredo das URLs de leitura das fotos; ausente, deriva de JWT_EQUIPE_SECRET
  ARQUIVOS_URL_SECRET: z.string().min(32).optional(),
})

const envValidoSchema = envBaseSchema
  .refine((env) => env.NODE_ENV !== 'production' || env.TRUST_PROXY >= 1, {
    path: ['TRUST_PROXY'],
    error: 'TRUST_PROXY deve ser 1 ou mais em produção (a API fica atrás do proxy)',
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== 'production') return
    for (const campo of ['S3_ENDPOINT', 'S3_ACCESS_KEY', 'S3_SECRET_KEY'] as const) {
      if (env[campo] === undefined) {
        ctx.addIssue({
          code: 'custom',
          path: [campo],
          message: `${campo} é obrigatória em produção`,
        })
      }
    }
  })

const ENDPOINT_S3_DE_DESENVOLVIMENTO = 'http://127.0.0.1:4714'

export const envSchema = envValidoSchema.transform((env) => ({
  ...env,
  // sem configuração explícita: loopback em desenvolvimento, todas as interfaces em produção
  // (na produção a API roda em container atrás do proxy)
  API_HOST: env.API_HOST ?? (env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1'),
  COOKIE_SECURE: env.COOKIE_SECURE ?? env.NODE_ENV === 'production',
  S3_ENDPOINT: env.S3_ENDPOINT ?? ENDPOINT_S3_DE_DESENVOLVIMENTO,
  S3_ACCESS_KEY: env.S3_ACCESS_KEY ?? env.MINIO_ROOT_USER ?? 'becas',
  S3_SECRET_KEY: env.S3_SECRET_KEY ?? env.MINIO_ROOT_PASSWORD ?? 'becas-minio-dev',
  // o teste usa um bucket próprio para nunca misturar arquivos com os de desenvolvimento
  S3_BUCKET_EFETIVO: env.NODE_ENV === 'test' ? env.S3_BUCKET_TEST : env.S3_BUCKET,
  ARQUIVOS_URL_SECRET:
    env.ARQUIVOS_URL_SECRET ??
    createHmac('sha256', env.JWT_EQUIPE_SECRET).update('becas:arquivos-url:v1').digest('hex'),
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
