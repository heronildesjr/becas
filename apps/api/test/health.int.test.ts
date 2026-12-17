import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { criarApp } from './helpers'

describe('health', () => {
  let app: NestExpressApplication

  beforeAll(async () => {
    app = await criarApp()
  })
  afterAll(async () => {
    await app.close()
  })

  it('GET /api/health responde ok sem autenticação', async () => {
    const res = await request(app.getHttpServer()).get('/api/health')
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ status: 'ok' })
    expect(typeof (res.body as { uptime: number }).uptime).toBe('number')
  })

  it('rota inexistente devolve o formato de erro padrão', async () => {
    const res = await request(app.getHttpServer()).get('/api/nao-existe')
    expect(res.status).toBe(404)
    expect(res.body).toMatchObject({ statusCode: 404, code: 'NAO_ENCONTRADO' })
  })
})
