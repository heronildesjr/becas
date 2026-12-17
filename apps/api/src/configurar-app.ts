import type { NestExpressApplication } from '@nestjs/platform-express'
import { TIPOS_FOTO } from '@becas/shared'
import cookieParser from 'cookie-parser'
import helmet from 'helmet'
import type { Env } from './config/env'

/** Opções do NestFactory: os parsers de corpo são registrados em configurarApp. */
export const OPCOES_APP = { bodyParser: false } as const

/** Configuração comum a produção e aos testes de integração. */
export function configurarApp(app: NestExpressApplication, env: Pick<Env, 'TRUST_PROXY'>): void {
  app.setGlobalPrefix('api')
  app.set('trust proxy', env.TRUST_PROXY)
  app.useBodyParser('json', { limit: '100kb' })
  // foto (corpo bruto da imagem) e CSV de importação: só estes tipos, com limite próprio
  app.useBodyParser('raw', { type: [...TIPOS_FOTO], limit: '2mb' })
  app.useBodyParser('text', { type: 'text/csv', limit: '1mb' })
  app.use(helmet())
  app.use(cookieParser())
  app.enableShutdownHooks()
}
