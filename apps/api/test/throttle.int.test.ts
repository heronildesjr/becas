import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

describe('limite de tentativas de login', () => {
  let app: NestExpressApplication
  const ambienteOriginal = process.env.NODE_ENV

  beforeAll(async () => {
    // fora do ambiente de teste o ThrottlerGuard fica ativo
    // a config do AppModule � lida na importa��o, ent�o o import vem depois de trocar o ambiente
    process.env.NODE_ENV = 'development'
    const { criarApp } = await import('./helpers.js')
    app = await criarApp()
  })
  afterAll(async () => {
    process.env.NODE_ENV = ambienteOriginal
    await app.close()
  })

  it('a sexta tentativa no minuto dá 429 MUITAS_TENTATIVAS', async () => {
    const tentar = () =>
      request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'ninguem@exemplo.local', senha: 'qualquer' })
    for (let i = 0; i < 5; i += 1) expect((await tentar()).status).toBe(401)
    const bloqueada = await tentar()
    expect(bloqueada.status).toBe(429)
    expect(bloqueada.body).toMatchObject({ statusCode: 429, code: 'MUITAS_TENTATIVAS' })
  })
})
