import { Test } from '@nestjs/testing'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { AppModule } from '../src/app.module'
import { configurarApp } from '../src/configurar-app'

export async function criarApp(): Promise<NestExpressApplication> {
  const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile()
  const app = modulo.createNestApplication<NestExpressApplication>()
  configurarApp(app, { TRUST_PROXY: 0 })
  await app.init()
  return app
}
