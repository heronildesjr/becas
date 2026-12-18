import type { NestExpressApplication } from '@nestjs/platform-express'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { AlmoxarifadoService } from '../src/almoxarifado/almoxarifado.service'
import {
  conferirConsistencia,
  criarCenario,
  darEntrada,
  mover,
  type Cenario,
} from './almoxarifado-util'
import { criarApp } from './helpers'

describe('almoxarifado: ajuste de inventário e caminho do erro', () => {
  let app: NestExpressApplication
  let c: Cenario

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

  const ajuste = (comando: Parameters<AlmoxarifadoService['movimentar']>[0]) =>
    app
      .get(AlmoxarifadoService)
      .movimentar(comando, { usuarioId: c.usuarioId, origemRef: 'contagem:1' })

  it('sobra de unidade que já está DISPONIVEL é 409 (não vira falta)', async () => {
    const entrada = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 1 })
    const id = entrada.unidadesCriadas[0]?.id ?? ''
    await expect(
      ajuste({
        tipo: 'AJUSTE_INVENTARIO',
        faltas: { unidades: [], saldos: [] },
        sobras: { unidades: [{ unidadeId: id, localParaId: c.salaB }], saldos: [] },
      }),
    ).rejects.toMatchObject({ codigo: 'CONFLITO', detalhes: [{ path: 'sobras.unidades.0' }] })
  })

  it('falta de unidade que já está EXTRAVIADA é 409', async () => {
    const entrada = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 1 })
    const id = entrada.unidadesCriadas[0]?.id ?? ''
    await mover(app, c.usuarioId, {
      tipo: 'SAIDA',
      unidades: [id],
      saldos: [],
      parametros: { destino: 'EM_USO' },
      motivo: null,
      fotoIds: [],
    })
    await mover(app, c.usuarioId, {
      tipo: 'EXTRAVIO',
      unidades: [id],
      saldos: [],
      parametros: {},
      motivo: 'Não voltou',
      fotoIds: [],
    })
    await expect(
      ajuste({
        tipo: 'AJUSTE_INVENTARIO',
        faltas: { unidades: [id], saldos: [] },
        sobras: { unidades: [], saldos: [] },
      }),
    ).rejects.toMatchObject({ codigo: 'CONFLITO', detalhes: [{ path: 'faltas.unidades.0' }] })
  })

  it('baixa de 10 com a 3ª extraviada e motivo DESGASTE aponta unidades.2', async () => {
    const entrada = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 10 })
    const ids = entrada.unidadesCriadas.map((u) => u.id)
    const terceira = ids[2] ?? ''
    await mover(app, c.usuarioId, {
      tipo: 'SAIDA',
      unidades: [terceira],
      saldos: [],
      parametros: { destino: 'EM_USO' },
      motivo: null,
      fotoIds: [],
    })
    await mover(app, c.usuarioId, {
      tipo: 'EXTRAVIO',
      unidades: [terceira],
      saldos: [],
      parametros: {},
      motivo: 'Não voltou',
      fotoIds: [],
    })
    await expect(
      mover(app, c.usuarioId, {
        tipo: 'BAIXA',
        unidades: ids,
        saldos: [],
        motivoBaixa: 'DESGASTE',
        motivo: null,
        fotoIds: [],
      }),
    ).rejects.toMatchObject({ codigo: 'CONFLITO', detalhes: [{ path: 'unidades.2' }] })
  })
  it('unidade repetida entre os alvos é 400, inclusive entre faltas e sobras', async () => {
    const entrada = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 1 })
    const id = entrada.unidadesCriadas[0]?.id ?? ''
    await expect(
      mover(app, c.usuarioId, {
        tipo: 'TRANSFERENCIA_LOCAL',
        unidades: [id, id],
        saldos: [],
        parametros: { localParaId: c.salaB },
        motivo: null,
        fotoIds: [],
      }),
    ).rejects.toMatchObject({ codigo: 'VALIDACAO', detalhes: [{ path: 'unidades.1' }] })
    await expect(
      ajuste({
        tipo: 'AJUSTE_INVENTARIO',
        faltas: { unidades: [id], saldos: [] },
        sobras: { unidades: [{ unidadeId: id, localParaId: c.salaB }], saldos: [] },
      }),
    ).rejects.toMatchObject({ codigo: 'VALIDACAO' })
  })

  it('campo faltando e local de origem inexistente do saldo são 400', async () => {
    await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 5 })
    const alvo = {
      varianteId: c.quantidade,
      condicao: 'NOVA' as const,
      statusDe: 'DISPONIVEL' as const,
      localDeId: c.salaA,
      qtd: 1,
    }
    await expect(
      mover(app, c.usuarioId, {
        tipo: 'SAIDA',
        unidades: [],
        saldos: [alvo],
        parametros: {},
        motivo: null,
        fotoIds: [],
      }),
    ).rejects.toMatchObject({ codigo: 'VALIDACAO', detalhes: [{ path: 'destino' }] })
    await expect(
      mover(app, c.usuarioId, {
        tipo: 'SAIDA',
        unidades: [],
        saldos: [{ ...alvo, localDeId: '019e0000-0000-7000-8000-000000000000' }],
        parametros: { destino: 'EM_USO' },
        motivo: null,
        fotoIds: [],
      }),
    ).rejects.toMatchObject({ codigo: 'VALIDACAO', detalhes: [{ path: 'saldos.0.localDeId' }] })
  })
})
