import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  conferirConsistencia,
  criarCenario,
  darEntrada,
  mover,
  sessaoDe,
  type Cenario,
} from './almoxarifado-util'
import { criarApp } from './helpers'

interface Linha {
  id: string
  codigo: string
  usos: number
  reavaliacao: { pendente: boolean; limiar: number | null }
}

describe('almoxarifado: fila de reavaliação, resumo e busca', () => {
  let app: NestExpressApplication
  let c: Cenario
  let admin: string
  const http = () => request(app.getHttpServer())
  const get = (url: string, token = admin) => http().get(url).set('Authorization', token)

  beforeAll(async () => {
    app = await criarApp()
  })
  afterAll(async () => {
    await app.close()
  })
  beforeEach(async () => {
    c = await criarCenario(app)
    admin = await sessaoDe(app, 'ADMIN')
  })
  afterEach(async () => {
    await conferirConsistencia(app)
  })

  /** Um ciclo de uso: sai, volta direto ao local (conta 1 uso). */
  async function usar(id: string, vezes: number): Promise<void> {
    for (let i = 0; i < vezes; i += 1) {
      await mover(app, c.usuarioId, {
        tipo: 'SAIDA',
        unidades: [id],
        saldos: [],
        parametros: { destino: 'EM_USO' },
        motivo: null,
        fotoIds: [],
      })
      await mover(app, c.usuarioId, {
        tipo: 'RETORNO',
        unidades: [id],
        saldos: [],
        parametros: { destino: 'DISPONIVEL', localParaId: c.salaA },
        motivo: null,
        fotoIds: [],
      })
    }
  }
  const fila = async () =>
    (await get('/api/almoxarifado/unidades?reavaliacao=true')).body as { data: Linha[] }
  const pendentes = async () =>
    ((await get('/api/almoxarifado/resumo')).body as { reavaliacoesPendentes: number })
      .reavaliacoesPendentes

  it('cruza o limiar 10 no décimo retorno, a avaliação tira da fila e o 25 traz de volta', async () => {
    const entrada = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 1 })
    const id = entrada.unidadesCriadas[0]?.id ?? ''
    await usar(id, 9)
    expect((await fila()).data).toHaveLength(0)
    expect(await pendentes()).toBe(0)
    await usar(id, 1)
    const naFila = (await fila()).data
    expect(naFila).toHaveLength(1)
    expect(naFila[0]).toMatchObject({ id, usos: 10, reavaliacao: { pendente: true, limiar: 10 } })
    expect(await pendentes()).toBe(1)

    // condição mantida: tira da fila sem mudar nada
    await mover(app, c.usuarioId, {
      tipo: 'MUDANCA_CONDICAO',
      unidades: [id],
      saldos: [],
      parametros: { condicaoPara: 'SEMINOVA' },
      motivo: null,
      fotoIds: [],
    })
    expect((await fila()).data).toHaveLength(0)
    expect(await pendentes()).toBe(0)

    await usar(id, 15)
    const outra = (await fila()).data
    expect(outra[0]).toMatchObject({ usos: 25, reavaliacao: { pendente: true, limiar: 25 } })
    const lista = await get(`/api/almoxarifado/unidades?q=${entrada.unidadesCriadas[0]?.codigo}`)
    expect((lista.body as { data: Linha[] }).data[0]?.reavaliacao).toEqual({
      pendente: true,
      limiar: 25,
    })
  }, 60_000)

  it('a fila vem com a de mais usos primeiro, e tipo sem limiares nunca entra', async () => {
    const entrada = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 2 })
    const [a, b] = entrada.unidadesCriadas
    await usar(a?.id ?? '', 10)
    await usar(b?.id ?? '', 12)
    expect((await fila()).data.map((l) => l.usos)).toEqual([12, 10])
    expect(await pendentes()).toBe(2)
  }, 60_000)

  it('extraviada e baixada saem da fila e da contagem', async () => {
    const entrada = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 2 })
    const [a, b] = entrada.unidadesCriadas
    await usar(a?.id ?? '', 10)
    await usar(b?.id ?? '', 10)
    expect(await pendentes()).toBe(2)
    // a primeira some ao ser extraviada
    await mover(app, c.usuarioId, {
      tipo: 'SAIDA',
      unidades: [a?.id ?? ''],
      saldos: [],
      parametros: { destino: 'EM_USO' },
      motivo: null,
      fotoIds: [],
    })
    await mover(app, c.usuarioId, {
      tipo: 'EXTRAVIO',
      unidades: [a?.id ?? ''],
      saldos: [],
      parametros: {},
      motivo: 'Não voltou do evento',
      fotoIds: [],
    })
    expect((await fila()).data.map((l) => l.id)).toEqual([b?.id])
    expect(await pendentes()).toBe(1)
    const extraviada = await get(`/api/almoxarifado/unidades?q=${a?.codigo}&status=EXTRAVIADA`)
    expect((extraviada.body as { data: Linha[] }).data[0]?.reavaliacao.pendente).toBe(false)
    // a segunda some ao ser baixada
    await mover(app, c.usuarioId, {
      tipo: 'BAIXA',
      unidades: [b?.id ?? ''],
      saldos: [],
      motivoBaixa: 'DESGASTE',
      motivo: null,
      fotoIds: [],
    })
    expect((await fila()).data).toHaveLength(0)
    expect(await pendentes()).toBe(0)
  }, 60_000)

  it('resumo e busca global', async () => {
    const vazio = await get('/api/almoxarifado/resumo')
    expect(vazio.body).toMatchObject({ locais: 2, fornecedores: 0, lotes: 0, unidades: 0 })
    const entrada = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 2 })
    await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 7 })
    await mover(app, c.usuarioId, {
      tipo: 'BAIXA',
      unidades: [entrada.unidadesCriadas[0]?.id ?? ''],
      saldos: [],
      motivoBaixa: 'DESGASTE',
      motivo: null,
      fotoIds: [],
    })
    const resumo = await get('/api/almoxarifado/resumo')
    expect(resumo.body).toMatchObject({ unidades: 1, pecasEmSaldo: 7, reavaliacoesPendentes: 0 })

    const codigo = entrada.unidadesCriadas[1]?.codigo ?? ''
    const busca = await get(`/api/almoxarifado/busca?q=${codigo.slice(0, 4).toLowerCase()}`)
    expect(busca.status).toBe(200)
    expect(
      (busca.body as { unidades: { codigo: string }[] }).unidades.map((u) => u.codigo),
    ).toContain(codigo)
    const porLocal = await get('/api/almoxarifado/busca?q=sala')
    expect(
      (porLocal.body as { locais: { caminho: string }[] }).locais.map((l) => l.caminho),
    ).toEqual(['Sala A', 'Sala B'])
    expect((await get('/api/almoxarifado/busca?q=a')).status).toBe(400)
    expect((await get('/api/almoxarifado/busca')).status).toBe(400)
    const atendente = await sessaoDe(app, 'ATENDENTE')
    expect((await get('/api/almoxarifado/resumo', atendente)).status).toBe(200)
  })
})
