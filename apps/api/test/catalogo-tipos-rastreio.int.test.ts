import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { PrismaService } from '../src/prisma/prisma.service'
import { conferirConsistencia, criarCenario, darEntrada, type Cenario } from './almoxarifado-util'
import { sessaoDe } from './catalogo-util'
import { criarApp } from './helpers'

interface TipoResposta {
  id: string
  rastreio: string
  temEstoque: boolean
}
interface ErroResposta {
  code: string
  details?: { path: string; message: string }[]
}

describe('catálogo: rastreio do tipo depois do primeiro estoque', () => {
  let app: NestExpressApplication
  let admin: string
  let cenario: Cenario
  const http = () => request(app.getHttpServer())

  beforeAll(async () => {
    app = await criarApp()
  })
  afterAll(async () => {
    await app.close()
  })
  beforeEach(async () => {
    admin = await sessaoDe(app, 'ADMIN')
    cenario = await criarCenario(app)
  })
  afterEach(async () => {
    await conferirConsistencia(app)
  })

  const tipoDe = async (varianteId: string) => {
    const v = await app
      .get(PrismaService)
      .variante.findUniqueOrThrow({ where: { id: varianteId }, select: { modelo: true } })
    return v.modelo.tipoPecaId
  }
  const alterar = (id: string, corpo: object) =>
    http().patch(`/api/catalogo/tipos/${id}`).set('Authorization', admin).send(corpo)
  const ler = async (id: string) =>
    (await http().get(`/api/catalogo/tipos/${id}`).set('Authorization', admin)).body as TipoResposta

  it('sem movimento, o rastreio ainda muda e temEstoque é falso', async () => {
    const tipoId = await tipoDe(cenario.quantidade)
    expect((await ler(tipoId)).temEstoque).toBe(false)
    const res = await alterar(tipoId, { rastreio: 'UNITARIO', limiaresReavaliacao: [10] })
    expect(res.status).toBe(200)
    expect((res.body as TipoResposta).rastreio).toBe('UNITARIO')
  })

  it('com movimento, trocar o rastreio dá 409 em rastreio e temEstoque fica verdadeiro', async () => {
    const tipoId = await tipoDe(cenario.quantidade)
    await darEntrada(app, cenario, {
      varianteId: cenario.quantidade,
      localId: cenario.salaA,
      qtd: 3,
    })
    expect((await ler(tipoId)).temEstoque).toBe(true)

    const res = await alterar(tipoId, { rastreio: 'UNITARIO', limiaresReavaliacao: [10] })
    expect(res.status).toBe(409)
    expect((res.body as ErroResposta).code).toBe('CONFLITO')
    expect((res.body as ErroResposta).details).toEqual([
      {
        path: 'rastreio',
        message: 'Já existe estoque deste tipo. O rastreio não pode mais mudar.',
      },
    ])
    expect((await ler(tipoId)).rastreio).toBe('QUANTIDADE')
  })

  it('com movimento, mandar o mesmo rastreio e mudar outro campo funciona', async () => {
    const tipoId = await tipoDe(cenario.unitaria)
    await darEntrada(app, cenario, { varianteId: cenario.unitaria, localId: cenario.salaA, qtd: 1 })
    const res = await alterar(tipoId, { rastreio: 'UNITARIO', prepDias: 4 })
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ rastreio: 'UNITARIO', prepDias: 4, temEstoque: true })
  })

  it('a listagem informa temEstoque por tipo', async () => {
    const comEstoque = await tipoDe(cenario.quantidade)
    await darEntrada(app, cenario, {
      varianteId: cenario.quantidade,
      localId: cenario.salaA,
      qtd: 1,
    })
    const res = await http().get('/api/catalogo/tipos').set('Authorization', admin)
    const dados = (res.body as { data: TipoResposta[] }).data
    expect(dados.find((t) => t.id === comEstoque)?.temEstoque).toBe(true)
    expect(dados.filter((t) => t.id !== comEstoque).every((t) => !t.temEstoque)).toBe(true)
  })

  it('movimentos e baixas pelas rotas: ADMIN baixa, a operação aparece no ledger', async () => {
    await darEntrada(app, cenario, {
      varianteId: cenario.quantidade,
      localId: cenario.salaA,
      qtd: 5,
    })
    const mov = await http()
      .post('/api/almoxarifado/movimentos')
      .set('Authorization', admin)
      .send({
        tipo: 'SAIDA',
        destino: 'EM_USO',
        saldos: [
          {
            varianteId: cenario.quantidade,
            condicao: 'NOVA',
            statusDe: 'DISPONIVEL',
            localDeId: cenario.salaA,
            qtd: 2,
          },
        ],
      })
    expect(mov.status).toBe(201)
    expect(mov.body).toMatchObject({ movimentos: 1 })

    const baixa = await http()
      .post('/api/almoxarifado/baixas')
      .set('Authorization', admin)
      .send({
        motivoBaixa: 'DESGASTE',
        saldos: [
          {
            varianteId: cenario.quantidade,
            condicao: 'NOVA',
            statusDe: 'DISPONIVEL',
            localDeId: cenario.salaA,
            qtd: 1,
          },
        ],
      })
    expect(baixa.status).toBe(201)

    const demais = await http()
      .post('/api/almoxarifado/movimentos')
      .set('Authorization', admin)
      .send({
        tipo: 'SAIDA',
        destino: 'EM_USO',
        saldos: [
          {
            varianteId: cenario.quantidade,
            condicao: 'NOVA',
            statusDe: 'DISPONIVEL',
            localDeId: cenario.salaA,
            qtd: 9,
          },
        ],
      })
    expect(demais.status).toBe(409)
    expect((demais.body as ErroResposta).details?.[0]?.path).toMatch(/^saldos\.0/)
  })
})
