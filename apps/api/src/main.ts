import 'reflect-metadata'
import { ConfigService } from '@nestjs/config'
import { NestFactory } from '@nestjs/core'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { AppModule } from './app.module'
import { OPCOES_APP, configurarApp } from './configurar-app'
import type { Env } from './config/env'

async function iniciar(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, OPCOES_APP)
  const config = app.get<ConfigService<Env, true>>(ConfigService)
  configurarApp(app, { TRUST_PROXY: config.get('TRUST_PROXY', { infer: true }) })
  // Sem CORS: admin e API ficam na mesma origem (proxy do Vite em dev, Caddy em produção).
  await app.listen(config.get('API_PORT', { infer: true }), config.get('API_HOST', { infer: true }))
}

void iniciar()
