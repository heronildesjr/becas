import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { PrismaService } from '../src/prisma/prisma.service'
import { criarGrade, criarModelo, criarTipo, criarVariante, sessaoDe } from './catalogo-util'
import { criarApp } from './helpers'

interface TamanhoResposta {
  id: string
  rotulo: string
  ordem: number
  medidaMin: number | null
  medidaMax: number | null
  totalVariantes: number
}
interface GradeResposta {
  id: string
  nome: string
  ativo: boolean
  tamanhos: TamanhoResposta[]
  totalTipos: number
}
interface ListaResposta {
  data: GradeResposta[]
  meta: { page: number; pageSize: number; total: number; totalPages: number }
}
interface ErroResposta {
  code: string
  message: string
  details?: { path: string; message: string }[]
}

describe('catálogo: grades', () => {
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

  const tamanho = (rotulo: string, extra: object = {}) => ({
    rotulo,
    medidaMin: null,
    medidaMax: null,
    ...extra,
  })

  it('cria a grade com os tamanhos na ordem enviada', async () => {
    const res = await http()
      .post('/api/catalogo/grades')
      .set('Authorization', admin)
      .send({
        nome: 'Becas  PP a XGG',
        tamanhos: [tamanho('PP', { medidaMin: 150, medidaMax: 157 }), tamanho('P'), tamanho('M')],
      })
    expect(res.status).toBe(201)
    const grade = res.body as GradeResposta
    expect(grade.nome).toBe('Becas PP a XGG')
    expect(grade.tamanhos.map((t) => [t.rotulo, t.ordem, t.totalVariantes])).toEqual([
      ['PP', 0, 0],
      ['P', 1, 0],
      ['M', 2, 0],
    ])
    expect(grade.tamanhos[0]).toMatchObject({ medidaMin: 150, medidaMax: 157 })
    expect(grade.totalTipos).toBe(0)
  })

  it('nome repetido com outra caixa e acento dá 409 apontando o campo', async () => {
    await criarGrade(app, { nome: 'Capelos único' })
    const res = await http()
      .post('/api/catalogo/grades')
      .set('Authorization', admin)
      .send({ nome: 'CAPELOS UNICO', tamanhos: [tamanho('U')] })
    expect(res.status).toBe(409)
    const corpo = res.body as ErroResposta
    expect(corpo.code).toBe('CONFLITO')
    expect(corpo.details?.[0]?.path).toBe('nome')
  })

  it('rótulo repetido pela chave dá 400 em tamanhos.N.rotulo', async () => {
    const res = await http()
      .post('/api/catalogo/grades')
      .set('Authorization', admin)
      .send({ nome: 'Grade', tamanhos: [tamanho('Único'), tamanho('unico')] })
    expect(res.status).toBe(400)
    expect((res.body as ErroResposta).details).toContainEqual({
      path: 'tamanhos.1.rotulo',
      message: 'Rótulo repetido',
    })
  })

  it('medida máxima menor que a mínima dá 400', async () => {
    const res = await http()
      .post('/api/catalogo/grades')
      .set('Authorization', admin)
      .send({ nome: 'Grade', tamanhos: [tamanho('P', { medidaMin: 170, medidaMax: 160 })] })
    expect(res.status).toBe(400)
    expect((res.body as ErroResposta).details?.[0]?.path).toBe('tamanhos.0.medidaMax')
  })

  it('PATCH reordena, renomeia, troca rótulos entre linhas, acrescenta e remove', async () => {
    const grade = await criarGrade(app, { nome: 'Original', tamanhos: ['P', 'M', 'G'] })
    const [p, m, g] = grade.tamanhos
    if (!p || !m || !g) throw new Error('fixture')

    const res = await http()
      .patch(`/api/catalogo/grades/${grade.id}`)
      .set('Authorization', admin)
      .send({
        nome: 'Renomeada',
        // troca P e M de rótulo, remove G, acrescenta GG
        tamanhos: [
          { id: m.id, ...tamanho('P') },
          { id: p.id, ...tamanho('M', { medidaMin: 1, medidaMax: 2 }) },
          tamanho('GG'),
        ],
      })
    expect(res.status).toBe(200)
    const corpo = res.body as GradeResposta
    expect(corpo.nome).toBe('Renomeada')
    expect(
      corpo.tamanhos.map((t) => [t.id === m.id ? 'm' : t.id === p.id ? 'p' : 'novo', t.rotulo]),
    ).toEqual([
      ['m', 'P'],
      ['p', 'M'],
      ['novo', 'GG'],
    ])
    expect(corpo.tamanhos.map((t) => t.ordem)).toEqual([0, 1, 2])
    const restantes = await app.get(PrismaService).tamanho.count({ where: { id: g.id } })
    expect(restantes).toBe(0)
  })

  it('PATCH só de nome e ativo preserva os tamanhos', async () => {
    const grade = await criarGrade(app, { tamanhos: ['P', 'M'] })
    const res = await http()
      .patch(`/api/catalogo/grades/${grade.id}`)
      .set('Authorization', admin)
      .send({ ativo: false })
    expect(res.status).toBe(200)
    const corpo = res.body as GradeResposta
    expect(corpo.ativo).toBe(false)
    expect(corpo.tamanhos.map((t) => t.rotulo)).toEqual(['P', 'M'])
  })

  it('PATCH com id de tamanho de outra grade dá 400 e não apaga nada', async () => {
    const a = await criarGrade(app, { nome: 'A', tamanhos: ['P', 'M'] })
    const b = await criarGrade(app, { nome: 'B', tamanhos: ['X'] })
    const alheio = b.tamanhos[0]
    if (!alheio) throw new Error('fixture')
    const res = await http()
      .patch(`/api/catalogo/grades/${a.id}`)
      .set('Authorization', admin)
      .send({ tamanhos: [{ id: alheio.id, ...tamanho('X') }] })
    expect(res.status).toBe(400)
    expect((res.body as ErroResposta).details?.[0]?.path).toBe('tamanhos.0.id')
    const mantidos = await app.get(PrismaService).tamanho.count({ where: { gradeId: a.id } })
    expect(mantidos).toBe(2)
  })

  it('remover tamanho com variante dá 409 e mantém a grade intacta', async () => {
    const grade = await criarGrade(app, { nome: 'Com variante', tamanhos: ['P', 'M'] })
    const [p, m] = grade.tamanhos
    if (!p || !m) throw new Error('fixture')
    const tipo = await criarTipo(app, { gradeId: grade.id })
    const modelo = await criarModelo(app, { tipoPecaId: tipo.id })
    await criarVariante(app, { modeloId: modelo.id, tamanhoId: m.id })

    const res = await http()
      .patch(`/api/catalogo/grades/${grade.id}`)
      .set('Authorization', admin)
      .send({ nome: 'Outro nome', tamanhos: [{ id: p.id, ...tamanho('PP') }] })
    expect(res.status).toBe(409)
    expect((res.body as ErroResposta).message).toBe(
      'O tamanho M tem variantes e não pode ser removido',
    )

    const depois = await http().get(`/api/catalogo/grades/${grade.id}`).set('Authorization', admin)
    const corpo = depois.body as GradeResposta
    expect(corpo.nome).toBe('Com variante')
    expect(corpo.tamanhos.map((t) => [t.rotulo, t.totalVariantes])).toEqual([
      ['P', 0],
      ['M', 1],
    ])
    expect(corpo.totalTipos).toBe(1)
  })

  it('GET por id inexistente dá 404 e id inválido dá 400', async () => {
    const inexistente = await http()
      .get('/api/catalogo/grades/0198a000-0000-7000-8000-000000000000')
      .set('Authorization', admin)
    expect(inexistente.status).toBe(404)
    const invalido = await http().get('/api/catalogo/grades/abc').set('Authorization', admin)
    expect(invalido.status).toBe(400)
  })

  it('lista com paginação, busca sem acento, filtro e ordenação', async () => {
    await criarGrade(app, { nome: 'Capelos', tamanhos: ['U'] })
    await criarGrade(app, { nome: 'Becas', tamanhos: ['U'] })
    await criarGrade(app, { nome: 'Único', tamanhos: ['U'], ativo: false })

    const todas = await http().get('/api/catalogo/grades').set('Authorization', admin)
    const lista = todas.body as ListaResposta
    expect(lista.data.map((g) => g.nome)).toEqual(['Becas', 'Capelos', 'Único'])
    expect(lista.meta).toMatchObject({ total: 3, totalPages: 1 })

    const desc = await http()
      .get('/api/catalogo/grades?sort=nome&order=desc&pageSize=2&page=2')
      .set('Authorization', admin)
    expect((desc.body as ListaResposta).data.map((g) => g.nome)).toEqual(['Becas'])
    expect((desc.body as ListaResposta).meta.totalPages).toBe(2)

    const busca = await http().get('/api/catalogo/grades?q=UNICO').set('Authorization', admin)
    expect((busca.body as ListaResposta).data.map((g) => g.nome)).toEqual(['Único'])

    const inativas = await http()
      .get('/api/catalogo/grades?ativo=false')
      .set('Authorization', admin)
    expect((inativas.body as ListaResposta).data).toHaveLength(1)

    const ruim = await http().get('/api/catalogo/grades?sort=senha').set('Authorization', admin)
    expect(ruim.status).toBe(400)
  })
})
