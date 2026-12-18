import type { NestExpressApplication } from '@nestjs/platform-express'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  conferirConsistencia,
  criarCenario,
  darEntrada,
  mover,
  type Cenario,
} from './almoxarifado-util'
import { dia, item, servicoDe } from './disponibilidade-util'
import { criarApp } from './helpers'

// RN-03: capacidade = peças em condição apta e status não impeditivo. Tipo Beca: mínima USADA.

describe('disponibilidade: capacidade', () => {
  let app: NestExpressApplication
  let c: Cenario
  const consultar = (extra = {}) =>
    servicoDe(app).consultar({
      varianteId: c.unitaria,
      retirada: dia(10),
      devolucao: dia(12),
      ...extra,
    })

  beforeAll(async () => {
    app = await criarApp()
  })
  afterAll(async () => {
    await app.close()
  })
  beforeEach(async () => {
    c = await criarCenario(app)
  })
  afterEach(async () => {
    await conferirConsistencia(app)
  })

  it('peça em manutenção sai da capacidade; em uso e em higienização continuam contando', async () => {
    const e = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 4 })
    const [a, b, d] = e.unidadesCriadas.map((u) => u.id)
    const base = { saldos: [], motivo: null, fotoIds: [] }
    await mover(app, c.usuarioId, {
      ...base,
      tipo: 'ENVIO_MANUTENCAO',
      unidades: [a ?? ''],
      parametros: {},
      motivo: 'Zíper',
    })
    await mover(app, c.usuarioId, {
      ...base,
      tipo: 'SAIDA',
      unidades: [b ?? ''],
      parametros: { destino: 'EM_USO' },
    })
    await mover(app, c.usuarioId, {
      ...base,
      tipo: 'ENVIO_HIGIENIZACAO',
      unidades: [d ?? ''],
      parametros: {},
    })
    expect(await consultar()).toMatchObject({ capacidade: 3, livre: 3 })
    expect(
      (await servicoDe(app).reservar([item(c.unitaria, 4, 10, 12)], { origemRef: 't' })).ok,
    ).toBe(false)
  })

  it('peça abaixo da condição mínima do tipo não conta', async () => {
    await darEntrada(app, c, {
      varianteId: c.unitaria,
      localId: c.salaA,
      qtd: 2,
      condicao: 'USADA',
    })
    await darEntrada(app, c, {
      varianteId: c.unitaria,
      localId: c.salaA,
      qtd: 3,
      condicao: 'DESGASTADA',
    })
    expect(await consultar()).toMatchObject({ condicaoMinima: 'USADA', capacidade: 2, livre: 2 })
  })

  it('a exigência de um kit mais exigente reduz a capacidade, e a reserva dela protege a vaga', async () => {
    await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 1, condicao: 'NOVA' })
    await darEntrada(app, c, {
      varianteId: c.unitaria,
      localId: c.salaA,
      qtd: 2,
      condicao: 'USADA',
    })
    expect(await consultar({ condicaoMinima: 'SEMINOVA' })).toMatchObject({
      capacidade: 1,
      livre: 1,
    })
    // a reserva premium (SEMINOVA) prende a única nova; sobram 2 usadas para a exigência comum
    await servicoDe(app).reservarOuFalhar(
      [item(c.unitaria, 1, 10, 12, { condicaoMinima: 'SEMINOVA' })],
      {
        origemRef: 't',
      },
    )
    expect(await consultar()).toMatchObject({ capacidade: 3, livre: 2 })
    expect(await consultar({ condicaoMinima: 'NOVA' })).toMatchObject({ capacidade: 1, livre: 0 })
  })

  it('peças por quantidade: saldo no almoxarifado e fora contam; manutenção não', async () => {
    await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 10 })
    const alvo = (qtd: number) => ({
      varianteId: c.quantidade,
      condicao: 'NOVA' as const,
      statusDe: 'DISPONIVEL' as const,
      localDeId: c.salaA,
      qtd,
    })
    await mover(app, c.usuarioId, {
      tipo: 'ENVIO_MANUTENCAO',
      unidades: [],
      saldos: [alvo(3)],
      parametros: {},
      motivo: 'Costura',
      fotoIds: [],
    })
    await mover(app, c.usuarioId, {
      tipo: 'SAIDA',
      unidades: [],
      saldos: [alvo(2)],
      parametros: { destino: 'EM_USO' },
      motivo: null,
      fotoIds: [],
    })
    const r = await servicoDe(app).consultar({
      varianteId: c.quantidade,
      retirada: dia(10),
      devolucao: dia(12),
    })
    expect(r).toMatchObject({ capacidade: 7, livre: 7 })
  })

  it('capacidade caindo depois da reserva aparece como livre zero, nunca negativo', async () => {
    const e = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 1 })
    await servicoDe(app).reservarOuFalhar([item(c.unitaria, 1, 10, 12)], { origemRef: 't' })
    await mover(app, c.usuarioId, {
      tipo: 'ENVIO_MANUTENCAO',
      unidades: [e.unidadesCriadas[0]?.id ?? ''],
      saldos: [],
      parametros: {},
      motivo: 'Rasgo',
      fotoIds: [],
    })
    const r = await consultar()
    expect(r.capacidade).toBe(0)
    expect(r.dias.every((d) => d.livre === 0)).toBe(true)
  })
})
