import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  conferirConsistencia,
  criarCenario,
  criarLocal,
  darEntrada,
  mover,
  sessaoDe,
  type Cenario,
} from './almoxarifado-util'
import { PrismaService } from '../src/prisma/prisma.service'
import { criarApp } from './helpers'

interface SaldoLinha {
  variante: { id: string; rotulo: string }
  emEstoque: number
  porCondicao: Record<string, number>
  fora: { EM_USO: number; HIGIENIZACAO: number; MANUTENCAO: number }
  locais: number
}
interface Detalhe {
  emEstoque: { condicao: string; local: { caminho: string }; qtd: number }[]
  fora: { condicao: string; status: string; qtd: number }[]
}

describe('almoxarifado: consulta de saldos', () => {
  let app: NestExpressApplication
  let c: Cenario
  let atendente: string
  const http = () => request(app.getHttpServer())
  const get = (url: string) => http().get(url).set('Authorization', atendente)

  beforeAll(async () => {
    app = await criarApp()
  })
  afterAll(async () => {
    await app.close()
  })
  beforeEach(async () => {
    c = await criarCenario(app)
    atendente = await sessaoDe(app, 'ATENDENTE')
  })
  afterEach(async () => {
    await conferirConsistencia(app)
  })

  const saldoOp = (
    tipo: 'SAIDA' | 'ENVIO_HIGIENIZACAO',
    qtd: number,
    condicao: 'NOVA' | 'USADA' = 'NOVA',
  ) =>
    mover(app, c.usuarioId, {
      tipo,
      unidades: [],
      saldos: [
        { varianteId: c.quantidade, condicao, statusDe: 'DISPONIVEL', localDeId: c.salaA, qtd },
      ],
      parametros: tipo === 'SAIDA' ? { destino: 'EM_USO' } : {},
      motivo: null,
      fotoIds: [],
    })

  it('agrega por condição e por status fora, e lista só variantes por quantidade', async () => {
    await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 10 })
    await darEntrada(app, c, {
      varianteId: c.quantidade,
      localId: c.salaB,
      qtd: 4,
      condicao: 'USADA',
    })
    await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 2 })
    await saldoOp('SAIDA', 3)
    await saldoOp('ENVIO_HIGIENIZACAO', 2)
    const res = await get('/api/almoxarifado/saldos?sort=cor&order=desc')
    expect(res.status).toBe(200)
    const linhas = (res.body as { data: SaldoLinha[] }).data
    // a variante por unidade não aparece; a azul está zerada e entra com zeros
    expect(linhas.map((l) => l.variante.rotulo)).toEqual([
      'Capelo padrão M Preto',
      'Capelo padrão M Azul',
    ])
    expect(linhas[0]).toMatchObject({
      emEstoque: 9,
      porCondicao: { NOVA: 5, SEMINOVA: 0, USADA: 4, DESGASTADA: 0, INSERVIVEL: 0 },
      fora: { EM_USO: 3, HIGIENIZACAO: 2, MANUTENCAO: 0 },
      locais: 2,
    })
    expect(linhas[1]).toMatchObject({ emEstoque: 0, locais: 0 })
  })

  it('comSaldo esconde as zeradas e localId filtra pelo ramo', async () => {
    const arara = await criarLocal(app, { nome: 'Arara A', paiId: c.salaA, tipo: 'ARARA' })
    await darEntrada(app, c, { varianteId: c.quantidade, localId: arara.id, qtd: 3 })
    const soComSaldo = await get('/api/almoxarifado/saldos?comSaldo=true')
    expect((soComSaldo.body as { meta: { total: number } }).meta.total).toBe(1)
    const todas = await get('/api/almoxarifado/saldos?comSaldo=false')
    expect((todas.body as { meta: { total: number } }).meta.total).toBe(2)
    const noRamo = await get(`/api/almoxarifado/saldos?localId=${c.salaA}`)
    expect((noRamo.body as { meta: { total: number } }).meta.total).toBe(1)
    const outroLocal = await get(`/api/almoxarifado/saldos?localId=${c.salaB}`)
    expect((outroLocal.body as { meta: { total: number } }).meta.total).toBe(0)
    const porBusca = await get('/api/almoxarifado/saldos?q=azul')
    expect((porBusca.body as { meta: { total: number } }).meta.total).toBe(1)
  })

  it('com localId, a condição, o total e os locais contam só o ramo escolhido', async () => {
    await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 10 })
    await darEntrada(app, c, {
      varianteId: c.quantidade,
      localId: c.salaB,
      qtd: 4,
      condicao: 'USADA',
    })
    const res = await get(`/api/almoxarifado/saldos?localId=${c.salaB}`)
    const linhas = (res.body as { data: SaldoLinha[] }).data
    expect(linhas).toHaveLength(1)
    expect(linhas[0]).toMatchObject({
      emEstoque: 4,
      porCondicao: { NOVA: 0, USADA: 4 },
      locais: 1,
    })
  })

  it('variante inativa com saldo continua listada; sem saldo, some', async () => {
    await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 3 })
    await app.get(PrismaService).variante.updateMany({
      where: { modelo: { tipoPeca: { rastreio: 'QUANTIDADE' } } },
      data: { ativo: false },
    })
    const res = await get('/api/almoxarifado/saldos')
    const ids = (res.body as { data: SaldoLinha[] }).data.map((l) => l.variante.id)
    expect(ids).toEqual([c.quantidade])
  })

  it('detalhe por local e por status fora, só com quantidade; 404 para variante por unidade', async () => {
    await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 6 })
    await darEntrada(app, c, {
      varianteId: c.quantidade,
      localId: c.salaB,
      qtd: 2,
      condicao: 'USADA',
    })
    await saldoOp('SAIDA', 6)
    const res = await get(`/api/almoxarifado/saldos/${c.quantidade}`)
    expect(res.status).toBe(200)
    const corpo = res.body as Detalhe
    expect(corpo.emEstoque).toEqual([
      { condicao: 'USADA', local: { id: c.salaB, caminho: 'Sala B' }, qtd: 2 },
    ])
    expect(corpo.fora).toEqual([{ condicao: 'NOVA', status: 'EM_USO', qtd: 6 }])
    expect((await get(`/api/almoxarifado/saldos/${c.unitaria}`)).status).toBe(404)
    expect(
      (await get('/api/almoxarifado/saldos/019a0000-0000-7000-8000-000000000000')).status,
    ).toBe(404)
  })

  it('movimentos da variante: livro dela, do mais novo ao mais antigo', async () => {
    await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 6 })
    await saldoOp('SAIDA', 2)
    const res = await get(`/api/almoxarifado/saldos/${c.quantidade}/movimentos`)
    expect(res.status).toBe(200)
    const corpo = res.body as {
      data: { tipo: string; qtd: number; unidade: unknown; lote: unknown }[]
    }
    expect(corpo.data.map((m) => [m.tipo, m.qtd])).toEqual([
      ['SAIDA', 2],
      ['ENTRADA_COMPRA', 6],
    ])
    expect(corpo.data[0]?.unidade).toBeNull()
    // o lote da entrada não aparece para o atendente
    expect(corpo.data[1]?.lote).toBeNull()
    const doAdmin = await http()
      .get(`/api/almoxarifado/saldos/${c.quantidade}/movimentos`)
      .set('Authorization', await sessaoDe(app, 'ADMIN'))
    const linhasAdmin = (doAdmin.body as { data: { lote: { numero: number } | null }[] }).data
    expect(linhasAdmin[1]?.lote?.numero).toEqual(expect.any(Number))
    expect((await get(`/api/almoxarifado/saldos/${c.unitaria}/movimentos`)).status).toBe(404)
  })
})
