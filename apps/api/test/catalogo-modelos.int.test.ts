import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  criarGrade,
  criarKit,
  criarModelo,
  criarTipo,
  criarVariante,
  sessaoDe,
} from './catalogo-util'
import { PrismaService } from '../src/prisma/prisma.service'
import { criarApp } from './helpers'

interface ModeloResposta {
  id: string
  nome: string
  descricao: string | null
  ativo: boolean
  tipoPeca: { id: string; nome: string; rastreio: string; ativo: boolean; gradeId: string }
  totalVariantes: number
}
interface ListaResposta {
  data: ModeloResposta[]
  meta: { total: number }
}
interface ErroResposta {
  code: string
  message: string
  details?: { path: string; message: string }[]
}

describe('catálogo: modelos', () => {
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

  const criar = (corpo: object) =>
    http().post('/api/catalogo/modelos').set('Authorization', admin).send(corpo)
  const alterar = (id: string, corpo: object) =>
    http().patch(`/api/catalogo/modelos/${id}`).set('Authorization', admin).send(corpo)

  async function base() {
    const grade = await criarGrade(app)
    const beca = await criarTipo(app, { gradeId: grade.id, nome: 'Beca' })
    const capelo = await criarTipo(app, { gradeId: grade.id, nome: 'Capelo' })
    return { grade, beca, capelo }
  }

  it('cria o modelo; descrição vazia vira null', async () => {
    const { beca } = await base()
    const res = await criar({ tipoPecaId: beca.id, nome: 'Tradicional', descricao: '  ' })
    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({
      nome: 'Tradicional',
      descricao: null,
      ativo: true,
      totalVariantes: 0,
      tipoPeca: { id: beca.id, nome: 'Beca', rastreio: 'UNITARIO', ativo: true },
    })
  })

  it('mesmo nome em tipos diferentes é aceito; no mesmo tipo dá 409 em nome', async () => {
    const { beca, capelo } = await base()
    expect(
      (await criar({ tipoPecaId: beca.id, nome: 'Tradicional', descricao: null })).status,
    ).toBe(201)
    expect(
      (await criar({ tipoPecaId: capelo.id, nome: 'Tradicional', descricao: null })).status,
    ).toBe(201)
    const repetido = await criar({ tipoPecaId: beca.id, nome: 'TRADICIONAL', descricao: null })
    expect(repetido.status).toBe(409)
    expect((repetido.body as ErroResposta).details?.[0]?.path).toBe('nome')
  })

  it('tipo inativo ou inexistente dá 400 em tipoPecaId', async () => {
    const grade = await criarGrade(app)
    const inativo = await criarTipo(app, { gradeId: grade.id, ativo: false })
    for (const tipoPecaId of [inativo.id, '0198a000-0000-7000-8000-000000000000']) {
      const res = await criar({ tipoPecaId, nome: 'X1', descricao: null })
      expect(res.status).toBe(400)
      expect((res.body as ErroResposta).details?.[0]?.path).toBe('tipoPecaId')
    }
  })

  it('trocar o tipo com variante dá 409; sem variante nem kit funciona', async () => {
    const { grade, beca, capelo } = await base()
    const comVariante = await criarModelo(app, { tipoPecaId: beca.id, nome: 'Com variante' })
    const tamanho = grade.tamanhos[0]
    if (!tamanho) throw new Error('fixture')
    await criarVariante(app, { modeloId: comVariante.id, tamanhoId: tamanho.id })
    const livre = await criarModelo(app, { tipoPecaId: beca.id, nome: 'Livre' })

    const bloqueado = await alterar(comVariante.id, { tipoPecaId: capelo.id })
    expect(bloqueado.status).toBe(409)
    expect((bloqueado.body as ErroResposta).details?.[0]?.path).toBe('tipoPecaId')

    const ok = await alterar(livre.id, { tipoPecaId: capelo.id })
    expect(ok.status).toBe(200)
    expect((ok.body as ModeloResposta).tipoPeca.id).toBe(capelo.id)
  })

  it('trocar o tipo para um que já tem modelo de mesmo nome dá 409', async () => {
    const { beca, capelo } = await base()
    await criarModelo(app, { tipoPecaId: capelo.id, nome: 'Tradicional' })
    const modelo = await criarModelo(app, { tipoPecaId: beca.id, nome: 'Tradicional' })
    const res = await alterar(modelo.id, { tipoPecaId: capelo.id })
    expect(res.status).toBe(409)
  })

  it('desativar modelo em kit ativo dá 409 citando o kit; em kit inativo desativa', async () => {
    const { beca } = await base()
    const modelo = await criarModelo(app, { tipoPecaId: beca.id })
    const kit = await criarKit(app, {
      nome: 'Kit de formatura',
      itens: [{ tipoPecaId: beca.id, modeloId: modelo.id }],
    })
    const bloqueado = await alterar(modelo.id, { ativo: false })
    expect(bloqueado.status).toBe(409)
    expect((bloqueado.body as ErroResposta).message).toContain('Kit de formatura')

    await app.get(PrismaService).kit.update({ where: { id: kit.id }, data: { ativo: false } })
    const ok = await alterar(modelo.id, { ativo: false })
    expect(ok.status).toBe(200)
    expect((ok.body as ModeloResposta).ativo).toBe(false)
  })

  it('PATCH parcial preserva os campos e aceita descrição nula', async () => {
    const { beca } = await base()
    const modelo = await criarModelo(app, { tipoPecaId: beca.id, descricao: 'Cetim' })
    const res = await alterar(modelo.id, { descricao: null })
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ nome: 'Beca tradicional', descricao: null })
  })

  it('lista com filtros, busca sem acento, ordenação e contagem de variantes', async () => {
    const { grade, beca, capelo } = await base()
    const a = await criarModelo(app, { tipoPecaId: beca.id, nome: 'Cetim' })
    await criarModelo(app, { tipoPecaId: capelo.id, nome: 'Clássico', ativo: false })
    const tamanho = grade.tamanhos[0]
    if (!tamanho) throw new Error('fixture')
    await criarVariante(app, { modeloId: a.id, tamanhoId: tamanho.id })

    const todos = (await http().get('/api/catalogo/modelos').set('Authorization', admin))
      .body as ListaResposta
    expect(todos.data.map((m) => [m.nome, m.totalVariantes])).toEqual([
      ['Cetim', 1],
      ['Clássico', 0],
    ])
    const porTipo = (
      await http().get(`/api/catalogo/modelos?tipoPecaId=${capelo.id}`).set('Authorization', admin)
    ).body as ListaResposta
    expect(porTipo.data.map((m) => m.nome)).toEqual(['Clássico'])
    const inativos = (
      await http().get('/api/catalogo/modelos?ativo=false&q=CLASSICO').set('Authorization', admin)
    ).body as ListaResposta
    expect(inativos.data).toHaveLength(1)
    const pelaTipo = (
      await http().get('/api/catalogo/modelos?sort=tipo&order=desc').set('Authorization', admin)
    ).body as ListaResposta
    expect(pelaTipo.data.map((m) => m.tipoPeca.nome)).toEqual(['Capelo', 'Beca'])
    expect(
      (await http().get('/api/catalogo/modelos?sort=x').set('Authorization', admin)).status,
    ).toBe(400)
  })

  it('GET por id inexistente dá 404', async () => {
    const res = await http()
      .get('/api/catalogo/modelos/0198a000-0000-7000-8000-000000000000')
      .set('Authorization', admin)
    expect(res.status).toBe(404)
  })
})
