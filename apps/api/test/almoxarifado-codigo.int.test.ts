import type { NestExpressApplication } from '@nestjs/platform-express'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { codigoGeradoValido } from '@becas/shared'
import { AlmoxarifadoService } from '../src/almoxarifado/almoxarifado.service'
import { PrismaService } from '../src/prisma/prisma.service'
import {
  conferirConsistencia,
  criarCenario,
  darEntrada,
  mover,
  type Cenario,
} from './almoxarifado-util'
import { criarApp } from './helpers'

describe('almoxarifado: código da unidade', () => {
  let app: NestExpressApplication
  let c: Cenario
  const prisma = () => app.get(PrismaService)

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

  it('o código de uma unidade baixada nunca volta: entrada legada com ele dá 409', async () => {
    const entrada = await darEntrada(app, c, {
      varianteId: c.unitaria,
      localId: c.salaA,
      qtd: 1,
      tipo: 'ENTRADA_LEGADO',
      condicao: 'USADA',
      codigos: ['AC-0412'],
    })
    const id = entrada.unidadesCriadas[0]?.id ?? ''
    await mover(app, c.usuarioId, {
      tipo: 'BAIXA',
      unidades: [id],
      saldos: [],
      motivoBaixa: 'DESGASTE',
      motivo: null,
      fotoIds: [],
    })
    await expect(
      darEntrada(app, c, {
        varianteId: c.unitaria,
        localId: c.salaA,
        qtd: 1,
        tipo: 'ENTRADA_LEGADO',
        condicao: 'USADA',
        codigos: ['AC-0412'],
      }),
    ).rejects.toMatchObject({
      codigo: 'CONFLITO',
      detalhes: [{ path: 'itens.0.codigos.0', message: 'Já existe uma unidade com este código' }],
    })
    expect(await prisma().unidade.count()).toBe(1)
  })

  it('código gerado depois de uma transação desfeita não repete o número', async () => {
    const primeira = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 2 })
    expect(primeira.unidadesCriadas.map((u) => u.codigo)).toEqual(['B0000018', 'B0000026'])

    // uma entrada que reserva os números 3 e 4 e é desfeita pelo chamador
    const marca = new Error('desfaz')
    await expect(
      prisma().$transaction(async (tx) => {
        const lote = await tx.loteEntrada.create({
          data: {
            tipo: 'COMPRA',
            data: new Date('2026-01-10T00:00:00.000Z'),
            criadoPorId: c.usuarioId,
            itens: {
              create: {
                ordem: 0,
                varianteId: c.unitaria,
                condicao: 'NOVA',
                localId: c.salaA,
                qtd: 2,
              },
            },
          },
          include: { itens: true },
        })
        const r = await app.get(AlmoxarifadoService).movimentar(
          {
            tipo: 'ENTRADA_COMPRA',
            itens: [
              {
                loteItemId: lote.itens[0]?.id ?? '',
                varianteId: c.unitaria,
                rastreioEsperado: 'UNITARIO',
                condicao: 'NOVA',
                localId: c.salaA,
                qtd: 2,
                custoUnit: null,
                adquiridaEm: '2026-01-10',
                codigos: null,
                corrigeBaixaId: null,
              },
            ],
          },
          { usuarioId: c.usuarioId, tx },
        )
        expect(r.unidadesCriadas.map((u) => u.codigo)).toEqual(['B0000034', 'B0000042'])
        throw marca
      }),
    ).rejects.toBe(marca)

    const seguinte = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 1 })
    // os números 3 e 4 foram gastos e não voltam: o próximo é o 5
    expect(seguinte.unidadesCriadas[0]?.codigo).toBe('B0000059')
    expect(await prisma().unidade.count()).toBe(3)
  })

  it('os códigos de vários lotes são todos distintos e válidos pelo dígito verificador', async () => {
    const codigos: string[] = []
    for (let i = 0; i < 3; i += 1) {
      const r = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 7 })
      codigos.push(...r.unidadesCriadas.map((u) => u.codigo))
    }
    expect(new Set(codigos).size).toBe(21)
    for (const codigo of codigos) expect(codigoGeradoValido(codigo), codigo).toBe(true)
  })

  it('o motor recusa código informado em peça por quantidade (o formato reservado é barrado pela rota, ver lotes)', async () => {
    await expect(
      darEntrada(app, c, {
        varianteId: c.quantidade,
        localId: c.salaA,
        qtd: 1,
        tipo: 'ENTRADA_LEGADO',
        condicao: 'USADA',
        codigos: ['AC-1'],
      }),
    ).rejects.toMatchObject({ codigo: 'VALIDACAO', detalhes: [{ path: 'itens.0.codigos' }] })
  })
})
