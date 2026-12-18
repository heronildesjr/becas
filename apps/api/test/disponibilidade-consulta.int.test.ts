import type { NestExpressApplication } from '@nestjs/platform-express'
import { disponibilidadeRespostaSchema, type PapelEquipe } from '@becas/shared'
import request from 'supertest'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { PrismaService } from '../src/prisma/prisma.service'
import {
  conferirConsistencia,
  criarCenario,
  darEntrada,
  sessaoDe,
  type Cenario,
} from './almoxarifado-util'
import { dia, item, servicoDe } from './disponibilidade-util'
import { criarApp } from './helpers'

describe('disponibilidade: GET /api/disponibilidade', () => {
  let app: NestExpressApplication
  let c: Cenario
  const tokens = new Map<PapelEquipe, string>()
  const http = () => request(app.getHttpServer())
  const get = (query: Record<string, string>, papel: PapelEquipe = 'ATENDENTE') =>
    http()
      .get('/api/disponibilidade')
      .query(query)
      .set('Authorization', tokens.get(papel) ?? '')

  beforeAll(async () => {
    app = await criarApp()
  })
  afterAll(async () => {
    await app.close()
  })
  beforeEach(async () => {
    c = await criarCenario(app)
    for (const papel of ['ADMIN', 'ALMOXARIFE', 'ATENDENTE'] as const) {
      tokens.set(papel, await sessaoDe(app, papel))
    }
    await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 3 })
  })
  afterEach(async () => {
    await conferirConsistencia(app)
  })

  it('responde a toda a equipe com o período, a capacidade e o livre por dia', async () => {
    await servicoDe(app).reservarOuFalhar([item(c.unitaria, 2, 11, 11)], { origemRef: 't' })
    for (const papel of ['ADMIN', 'ALMOXARIFE', 'ATENDENTE'] as const) {
      const res = await get(
        { varianteId: c.unitaria, retirada: dia(10), devolucao: dia(12) },
        papel,
      )
      expect(res.status).toBe(200)
      expect(disponibilidadeRespostaSchema.parse(res.body)).toEqual({
        variante: { id: c.unitaria, rotulo: 'Beca tradicional · M · Preta', ativa: true },
        condicaoMinima: 'USADA',
        periodo: { retirada: dia(10), devolucao: dia(12), inicio: dia(9), fim: dia(14) },
        capacidade: 3,
        livre: 1,
        // a reserva de D11 bloqueia de D10 a D13
        dias: [
          { data: dia(9), livre: 3 },
          { data: dia(10), livre: 1 },
          { data: dia(11), livre: 1 },
          { data: dia(12), livre: 1 },
          { data: dia(13), livre: 1 },
          { data: dia(14), livre: 3 },
        ],
      })
    }
  })

  it('a consulta não grava negativa (RN-09)', async () => {
    await get({ varianteId: c.unitaria, retirada: dia(10), devolucao: dia(12) })
    expect(await app.get(PrismaService).demandaNegada.count()).toBe(0)
  })

  it('variante inativa responde com capacidade zero', async () => {
    await app
      .get(PrismaService)
      .variante.update({ where: { id: c.unitaria }, data: { ativo: false } })
    const res = await get({ varianteId: c.unitaria, retirada: dia(10), devolucao: dia(10) })
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ variante: { ativa: false }, capacidade: 0, livre: 0 })
  })

  it('valida a query', async () => {
    const casos: [Record<string, string>, string][] = [
      [{ varianteId: 'x', retirada: dia(1), devolucao: dia(1) }, 'varianteId'],
      [{ varianteId: c.unitaria, retirada: dia(-1), devolucao: dia(1) }, 'retirada'],
      [{ varianteId: c.unitaria, retirada: dia(5), devolucao: dia(4) }, 'devolucao'],
      [{ varianteId: c.unitaria, retirada: dia(1), devolucao: dia(92) }, 'devolucao'],
      [
        {
          varianteId: c.unitaria,
          retirada: dia(1),
          devolucao: dia(1),
          condicaoMinima: 'INSERVIVEL',
        },
        'condicaoMinima',
      ],
      [
        { varianteId: '019e0000-0000-7000-8000-000000000000', retirada: dia(1), devolucao: dia(1) },
        'varianteId',
      ],
    ]
    for (const [query, path] of casos) {
      const res = await get(query)
      expect(res.status, JSON.stringify(query)).toBe(400)
      expect(res.body).toMatchObject({
        code: 'VALIDACAO',
        details: [expect.objectContaining({ path })],
      })
    }
  })

  it('exige sessão', async () => {
    const res = await http().get('/api/disponibilidade').query({ varianteId: c.unitaria })
    expect(res.status).toBe(401)
  })
})
