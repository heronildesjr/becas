import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { conferirConsistencia, criarFornecedor, sessaoDe } from './almoxarifado-util'
import { criarApp } from './helpers'

interface FornecedorResposta {
  id: string
  nome: string
  contato: string | null
  ativo: boolean
  totalLotes: number
}
interface ErroResposta {
  code: string
  details?: { path: string; message: string }[]
}

describe('almoxarifado: fornecedores', () => {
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
  afterEach(async () => {
    await conferirConsistencia(app)
  })

  const criar = (corpo: object, token = admin) =>
    http()
      .post('/api/almoxarifado/fornecedores')
      .set('Authorization', token)
      .send({ contato: null, ...corpo })

  it('cria, lista e edita sem exclusão', async () => {
    const res = await criar({ nome: 'Malharia Sol', contato: 'sol@exemplo.local' })
    expect(res.status).toBe(201)
    const criado = res.body as FornecedorResposta
    expect(criado).toMatchObject({
      nome: 'Malharia Sol',
      contato: 'sol@exemplo.local',
      ativo: true,
      totalLotes: 0,
    })

    const lista = await http().get('/api/almoxarifado/fornecedores').set('Authorization', admin)
    expect(lista.status).toBe(200)
    expect((lista.body as { data: FornecedorResposta[] }).data).toHaveLength(1)

    const editado = await http()
      .patch(`/api/almoxarifado/fornecedores/${criado.id}`)
      .set('Authorization', admin)
      .send({ contato: null, ativo: false })
    expect(editado.status).toBe(200)
    expect(editado.body).toMatchObject({ contato: null, ativo: false })

    const apagar = await http()
      .delete(`/api/almoxarifado/fornecedores/${criado.id}`)
      .set('Authorization', admin)
    expect(apagar.status).toBe(404)
  })

  it('recusa nome repetido pela chave (maiúsculas e acentos)', async () => {
    await criarFornecedor(app, { nome: 'Tecidos São João' })
    const res = await criar({ nome: '  TECIDOS sao joao ' })
    expect(res.status).toBe(409)
    expect((res.body as ErroResposta).details).toEqual([
      { path: 'nome', message: 'Já existe um fornecedor com este nome' },
    ])
  })

  it('recusa renomear para o nome de outro fornecedor, mas aceita o próprio', async () => {
    const a = await criarFornecedor(app, { nome: 'Alfa' })
    await criarFornecedor(app, { nome: 'Beta' })
    const conflito = await http()
      .patch(`/api/almoxarifado/fornecedores/${a.id}`)
      .set('Authorization', admin)
      .send({ nome: 'beta' })
    expect(conflito.status).toBe(409)
    const proprio = await http()
      .patch(`/api/almoxarifado/fornecedores/${a.id}`)
      .set('Authorization', admin)
      .send({ nome: 'ALFA' })
    expect(proprio.status).toBe(200)
  })

  it('duas criações paralelas com o mesmo nome: uma só passa', async () => {
    const respostas = await Promise.all([
      criar({ nome: 'Paralelo' }),
      criar({ nome: 'paralelo' }),
      criar({ nome: 'PARALELO' }),
    ])
    expect(respostas.filter((r) => r.status === 201)).toHaveLength(1)
    expect(respostas.filter((r) => r.status === 409)).toHaveLength(2)
  })

  it('lista com busca, filtro de ativo e ordenação', async () => {
    await criarFornecedor(app, { nome: 'Beta' })
    await criarFornecedor(app, { nome: 'Alfa', ativo: false })
    await criarFornecedor(app, { nome: 'Gama' })
    const get = (query: string) =>
      http().get(`/api/almoxarifado/fornecedores?${query}`).set('Authorization', admin)
    const todos = (await get('')).body as { data: FornecedorResposta[] }
    expect(todos.data.map((f) => f.nome)).toEqual(['Alfa', 'Beta', 'Gama'])
    const ativos = (await get('ativo=true')).body as { data: FornecedorResposta[] }
    expect(ativos.data.map((f) => f.nome)).toEqual(['Beta', 'Gama'])
    const busca = (await get('q=gam')).body as { data: FornecedorResposta[] }
    expect(busca.data.map((f) => f.nome)).toEqual(['Gama'])
    const inverso = (await get('order=desc')).body as { data: FornecedorResposta[] }
    expect(inverso.data[0]?.nome).toBe('Gama')
  })

  it('valida o corpo e o identificador', async () => {
    const curto = await criar({ nome: 'a' })
    expect(curto.status).toBe(400)
    const semNome = await criar({})
    expect(semNome.status).toBe(400)
    const idRuim = await http()
      .patch('/api/almoxarifado/fornecedores/nao-e-uuid')
      .set('Authorization', admin)
      .send({})
    expect(idRuim.status).toBe(400)
    const inexistente = await http()
      .patch('/api/almoxarifado/fornecedores/019a0000-0000-7000-8000-000000000000')
      .set('Authorization', admin)
      .send({ ativo: false })
    expect(inexistente.status).toBe(404)
  })

  it('permissões: almoxarife escreve, atendente nem lê, sem token é 401', async () => {
    const almoxarife = await sessaoDe(app, 'ALMOXARIFE')
    const atendente = await sessaoDe(app, 'ATENDENTE')
    expect((await criar({ nome: 'Do almoxarife' }, almoxarife)).status).toBe(201)
    expect((await criar({ nome: 'Do atendente' }, atendente)).status).toBe(403)
    // 403 antes da validação
    expect((await criar({}, atendente)).status).toBe(403)
    expect(
      (await http().get('/api/almoxarifado/fornecedores').set('Authorization', atendente)).status,
    ).toBe(403)
    expect((await http().get('/api/almoxarifado/fornecedores')).status).toBe(401)
  })
})
