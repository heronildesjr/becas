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

interface TipoResposta {
  id: string
  nome: string
  rastreio: string
  gradeId: string
  grade: { id: string; nome: string; ativo: boolean }
  condicaoMinLocacao: string
  limiaresReavaliacao: number[]
  prepDias: number
  higienizacaoDias: number
  ativo: boolean
  totalModelos: number
  totalVariantes: number
}
interface ListaResposta {
  data: TipoResposta[]
  meta: { total: number }
}
interface ErroResposta {
  code: string
  message: string
  details?: { path: string; message: string }[]
}

describe('catálogo: tipos de peça', () => {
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

  const entrada = (gradeId: string, extra: object = {}) => ({
    nome: 'Beca',
    rastreio: 'UNITARIO',
    gradeId,
    condicaoMinLocacao: 'USADA',
    limiaresReavaliacao: [10, 25],
    prepDias: 1,
    higienizacaoDias: 2,
    ...extra,
  })
  const criar = (corpo: object) =>
    http().post('/api/catalogo/tipos').set('Authorization', admin).send(corpo)
  const alterar = (id: string, corpo: object) =>
    http().patch(`/api/catalogo/tipos/${id}`).set('Authorization', admin).send(corpo)

  it('cria o tipo e devolve a grade e as contagens', async () => {
    const grade = await criarGrade(app, { nome: 'Becas' })
    const res = await criar(entrada(grade.id))
    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({
      nome: 'Beca',
      rastreio: 'UNITARIO',
      grade: { id: grade.id, nome: 'Becas', ativo: true },
      condicaoMinLocacao: 'USADA',
      limiaresReavaliacao: [10, 25],
      totalModelos: 0,
      totalVariantes: 0,
    })
  })

  it('nome repetido pela chave dá 409 em nome', async () => {
    const grade = await criarGrade(app)
    await criarTipo(app, { gradeId: grade.id, nome: 'Jabô' })
    const res = await criar(entrada(grade.id, { nome: 'JABO' }))
    expect(res.status).toBe(409)
    expect((res.body as ErroResposta).details?.[0]?.path).toBe('nome')
  })

  it('INSERVIVEL como condição mínima dá 400', async () => {
    const grade = await criarGrade(app)
    const res = await criar(entrada(grade.id, { condicaoMinLocacao: 'INSERVIVEL' }))
    expect(res.status).toBe(400)
  })

  it.each([
    ['fora de ordem', [25, 10]],
    ['repetidos', [10, 10]],
    ['zero', [0]],
    ['mais de cinco', [1, 2, 3, 4, 5, 6]],
  ])('limiares %s dão 400', async (_nome, limiares) => {
    const grade = await criarGrade(app)
    const res = await criar(entrada(grade.id, { limiaresReavaliacao: limiares }))
    expect(res.status).toBe(400)
    expect((res.body as ErroResposta).details?.[0]?.path).toContain('limiaresReavaliacao')
  })

  it('QUANTIDADE com limiar dá 400', async () => {
    const grade = await criarGrade(app)
    const res = await criar(entrada(grade.id, { rastreio: 'QUANTIDADE' }))
    expect(res.status).toBe(400)
    expect((res.body as ErroResposta).details?.[0]?.path).toBe('limiaresReavaliacao')
  })

  it('grade inexistente ou inativa dá 400 em gradeId', async () => {
    const inativa = await criarGrade(app, { nome: 'Inativa', ativo: false })
    for (const gradeId of [inativa.id, '0198a000-0000-7000-8000-000000000000']) {
      const res = await criar(entrada(gradeId))
      expect(res.status).toBe(400)
      expect((res.body as ErroResposta).details?.[0]?.path).toBe('gradeId')
    }
  })

  it('PATCH que muda para QUANTIDADE mantendo limiares dá 400 (regra após mesclar)', async () => {
    const grade = await criarGrade(app)
    const tipo = await criarTipo(app, { gradeId: grade.id, limiaresReavaliacao: [10, 25] })
    const ruim = await alterar(tipo.id, { rastreio: 'QUANTIDADE' })
    expect(ruim.status).toBe(400)
    expect((ruim.body as ErroResposta).details?.[0]?.path).toBe('limiaresReavaliacao')
    const bom = await alterar(tipo.id, { rastreio: 'QUANTIDADE', limiaresReavaliacao: [] })
    expect(bom.status).toBe(200)
    expect((bom.body as TipoResposta).rastreio).toBe('QUANTIDADE')
  })

  it('PATCH parcial preserva os outros campos', async () => {
    const grade = await criarGrade(app)
    const tipo = await criarTipo(app, { gradeId: grade.id, limiaresReavaliacao: [5] })
    const res = await alterar(tipo.id, { prepDias: 3 })
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ prepDias: 3, limiaresReavaliacao: [5], nome: 'Beca' })
  })

  it('desativar tipo em kit ativo dá 409 citando o kit; em kit inativo desativa', async () => {
    const grade = await criarGrade(app)
    const tipo = await criarTipo(app, { gradeId: grade.id })
    const kit = await criarKit(app, { nome: 'Beca completa', itens: [{ tipoPecaId: tipo.id }] })

    const bloqueado = await alterar(tipo.id, { ativo: false })
    expect(bloqueado.status).toBe(409)
    expect((bloqueado.body as ErroResposta).message).toContain('Beca completa')

    await app.get(PrismaService).kit.update({ where: { id: kit.id }, data: { ativo: false } })
    const liberado = await alterar(tipo.id, { ativo: false })
    expect(liberado.status).toBe(200)
    expect((liberado.body as TipoResposta).ativo).toBe(false)
  })

  it('trocar a grade com variantes dá 409; sem variantes funciona', async () => {
    const gradeA = await criarGrade(app, { nome: 'A', tamanhos: ['P'] })
    const gradeB = await criarGrade(app, { nome: 'B', tamanhos: ['U'] })
    const comVariante = await criarTipo(app, { gradeId: gradeA.id, nome: 'Com variante' })
    const semVariante = await criarTipo(app, { gradeId: gradeA.id, nome: 'Sem variante' })
    const modelo = await criarModelo(app, { tipoPecaId: comVariante.id })
    const tamanho = gradeA.tamanhos[0]
    if (!tamanho) throw new Error('fixture')
    await criarVariante(app, { modeloId: modelo.id, tamanhoId: tamanho.id })

    const bloqueado = await alterar(comVariante.id, { gradeId: gradeB.id })
    expect(bloqueado.status).toBe(409)
    expect((bloqueado.body as ErroResposta).details?.[0]?.path).toBe('gradeId')

    const livre = await alterar(semVariante.id, { gradeId: gradeB.id })
    expect(livre.status).toBe(200)
    expect((livre.body as TipoResposta).grade.id).toBe(gradeB.id)
  })

  it('lista com contagem de modelos e variantes, filtros e ordenação', async () => {
    const grade = await criarGrade(app, { tamanhos: ['P', 'M'] })
    const beca = await criarTipo(app, { gradeId: grade.id, nome: 'Beca' })
    await criarTipo(app, {
      gradeId: grade.id,
      nome: 'Faixa',
      rastreio: 'QUANTIDADE',
      ativo: false,
    })
    const modelo = await criarModelo(app, { tipoPecaId: beca.id })
    for (const t of grade.tamanhos)
      await criarVariante(app, { modeloId: modelo.id, tamanhoId: t.id })

    const todos = (await http().get('/api/catalogo/tipos').set('Authorization', admin))
      .body as ListaResposta
    expect(todos.data.map((t) => [t.nome, t.totalModelos, t.totalVariantes])).toEqual([
      ['Beca', 1, 2],
      ['Faixa', 0, 0],
    ])
    const filtrado = (
      await http()
        .get('/api/catalogo/tipos?rastreio=QUANTIDADE&ativo=false&q=FAIXA')
        .set('Authorization', admin)
    ).body as ListaResposta
    expect(filtrado.data.map((t) => t.nome)).toEqual(['Faixa'])
    const porRastreio = (
      await http().get('/api/catalogo/tipos?sort=rastreio&order=asc').set('Authorization', admin)
    ).body as ListaResposta
    expect(porRastreio.data.map((t) => t.rastreio)).toEqual(['UNITARIO', 'QUANTIDADE'])
    expect(
      (await http().get('/api/catalogo/tipos?sort=x').set('Authorization', admin)).status,
    ).toBe(400)
  })

  it('GET por id inexistente dá 404', async () => {
    const res = await http()
      .get('/api/catalogo/tipos/0198a000-0000-7000-8000-000000000000')
      .set('Authorization', admin)
    expect(res.status).toBe(404)
  })
})
