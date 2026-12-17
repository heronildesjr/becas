import type { NestExpressApplication } from '@nestjs/platform-express'
import cookieParser from 'cookie-parser'
import helmet from 'helmet'
import type { Env } from './config/env'

/** Opções do NestFactory: o parser de corpo é registrado em configurarApp (só JSON). */
export const OPCOES_APP = { bodyParser: false } as const

/** Configuração comum a produção e aos testes de integração. */
export function configurarApp(app: NestExpressApplication, env: Pick<Env, 'TRUST_PROXY'>): void {
  app.setGlobalPrefix('api')
  app.set('trust proxy', env.TRUST_PROXY)
  app.useBodyParser('json', { limit: '100kb' })
  app.use(helmet())
  app.use(cookieParser())
  app.enableShutdownHooks()
}
