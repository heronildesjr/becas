import type { NestExpressApplication } from '@nestjs/platform-express'
import cookieParser from 'cookie-parser'
import helmet from 'helmet'
import type { Env } from './config/env'

/** Configuração comum a produção e aos testes de integração. */
export function configurarApp(app: NestExpressApplication, env: Pick<Env, 'TRUST_PROXY'>): void {
  app.setGlobalPrefix('api')
  app.set('trust proxy', env.TRUST_PROXY)
  app.use(helmet())
  app.use(cookieParser())
  app.enableShutdownHooks()
}
