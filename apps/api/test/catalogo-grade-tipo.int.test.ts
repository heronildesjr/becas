import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { PrismaService } from '../src/prisma/prisma.service'
import { criarGrade, criarModelo, criarTipo, sessaoDe } from './catalogo-util'
import { criarApp } from './helpers'

interface ErroResposta {
  code: string
  details?: { path: string; message: string }[]
}

// Invariante da fase: a variante só aceita tamanho da grade do tipo do modelo.
describe('catálogo: grade x tipo', () => {
  let app: NestExpressApplication
  let admin: string
  const http = () => request(app.getHttpServer())

  beforeAll(async () => {
    app = await criarApp()
  })
  afterAll(async () => {
    await app.close()
  })
  beforeEach(async () => {
    admin = await sessaoDe(app, 'ADMIN')
  })

  const lote = (corpo: object) =>
    http().post('/api/catalogo/variantes/lote').set('Authorization', admin).send(corpo)

  it('lote com tamanho de outra grade dá 400 e não grava nada', async () => {
    const becas = await criarGrade(app, { nome: 'Becas', tamanhos: ['P', 'M'] })
    const capelos = await criarGrade(app, { nome: 'Capelos', tamanhos: ['54', '55'] })
    const tipo = await criarTipo(app, { gradeId: becas.id })
    const modelo = await criarModelo(app, { tipoPecaId: tipo.id })
    const certo = becas.tamanhos[0]?.id ?? ''
    const errado = capelos.tamanhos[0]?.id ?? ''

    const res = await lote({ modeloId: modelo.id, tamanhoIds: [certo, errado], cores: ['Preto'] })
    expect(res.status).toBe(400)
    expect((res.body as ErroResposta).code).toBe('VALIDACAO')
    expect((res.body as ErroResposta).details).toEqual([
      { path: 'tamanhoIds.1', message: 'Tamanho fora da grade do tipo de peça' },
    ])
    expect(await app.get(PrismaService).variante.count()).toBe(0)

    const previa = await http()
      .post('/api/catalogo/variantes/lote/previa')
      .set('Authorization', admin)
      .send({ modeloId: modelo.id, tamanhoIds: [errado], cores: ['Preto'] })
    expect(previa.status).toBe(400)
  })

  it('lote com tamanhos da grade certa grava', async () => {
    const becas = await criarGrade(app, { nome: 'Becas', tamanhos: ['P', 'M'] })
    const tipo = await criarTipo(app, { gradeId: becas.id })
    const modelo = await criarModelo(app, { tipoPecaId: tipo.id })
    const res = await lote({
      modeloId: modelo.id,
      tamanhoIds: becas.tamanhos.map((t) => t.id),
      cores: ['Preto'],
    })
    expect(res.status).toBe(201)
    expect(res.body).toEqual({ criadas: 2, existentes: 0 })
  })

  it('trocar a grade de um tipo com variantes dá 409; sem variantes funciona', async () => {
    const a = await criarGrade(app, { nome: 'A', tamanhos: ['P'] })
    const b = await criarGrade(app, { nome: 'B', tamanhos: ['U'] })
    const tipo = await criarTipo(app, { gradeId: a.id })
    const modelo = await criarModelo(app, { tipoPecaId: tipo.id })

    const livre = await http()
      .patch(`/api/catalogo/tipos/${tipo.id}`)
      .set('Authorization', admin)
      .send({ gradeId: b.id })
    expect(livre.status).toBe(200)

    await lote({
      modeloId: modelo.id,
      tamanhoIds: b.tamanhos.map((t) => t.id),
      cores: ['Preto'],
    })
    const bloqueado = await http()
      .patch(`/api/catalogo/tipos/${tipo.id}`)
      .set('Authorization', admin)
      .send({ gradeId: a.id })
    expect(bloqueado.status).toBe(409)
    expect((bloqueado.body as ErroResposta).details?.[0]?.path).toBe('gradeId')
  })

  it('remover da grade um tamanho com variante dá 409 e mantém a grade intacta', async () => {
    const grade = await criarGrade(app, { nome: 'Becas', tamanhos: ['P', 'M'] })
    const tipo = await criarTipo(app, { gradeId: grade.id })
    const modelo = await criarModelo(app, { tipoPecaId: tipo.id })
    const [p, m] = grade.tamanhos
    if (!p || !m) throw new Error('fixture')
    await lote({ modeloId: modelo.id, tamanhoIds: [m.id], cores: ['Preto'] })

    const res = await http()
      .patch(`/api/catalogo/grades/${grade.id}`)
      .set('Authorization', admin)
      .send({
        nome: 'Nome novo',
        tamanhos: [{ id: p.id, rotulo: 'PP', medidaMin: null, medidaMax: null }],
      })
    expect(res.status).toBe(409)
    const depois = await app.get(PrismaService).grade.findUniqueOrThrow({
      where: { id: grade.id },
      include: { tamanhos: { orderBy: { ordem: 'asc' } } },
    })
    expect(depois.nome).toBe('Becas')
    expect(depois.tamanhos.map((t) => t.rotulo)).toEqual(['P', 'M'])
  })
})
