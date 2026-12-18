import type { NestExpressApplication } from '@nestjs/platform-express'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { AlmoxarifadoService } from '../src/almoxarifado/almoxarifado.service'
import { verificarConsistencia } from '../src/almoxarifado/consistencia'
import { FornecedoresService } from '../src/almoxarifado/fornecedores.service'
import { LocaisService } from '../src/almoxarifado/locais.service'
import { LotesService } from '../src/almoxarifado/lotes.service'
import { semearAlmoxarifado, type ServicosDoSeed } from '../src/almoxarifado/semear-almoxarifado'
import { ArquivosService } from '../src/arquivos/arquivos.service'
import { semearCatalogo } from '../src/catalogo/semear-catalogo'
import { PrismaService } from '../src/prisma/prisma.service'
import { criarApp, criarUsuario } from './helpers'

describe('semearAlmoxarifado', () => {
  let app: NestExpressApplication
  let prisma: PrismaService
  let servicos: ServicosDoSeed

  beforeAll(async () => {
    app = await criarApp()
    prisma = app.get(PrismaService)
    servicos = {
      prisma,
      locais: app.get(LocaisService),
      fornecedores: app.get(FornecedoresService),
      lotes: app.get(LotesService),
      almoxarifado: app.get(AlmoxarifadoService),
      arquivos: app.get(ArquivosService),
    }
  })

  const prepararBase = async () => {
    await criarUsuario(app, { email: 'seed@exemplo.local' })
    await semearCatalogo(prisma)
  }
  afterAll(async () => {
    await app.close()
  })

  const contagens = async () => ({
    locais: await prisma.local.count(),
    fornecedores: await prisma.fornecedor.count(),
    lotes: await prisma.loteEntrada.count(),
    unidades: await prisma.unidade.count(),
    saldos: await prisma.saldo.count(),
    movimentos: await prisma.movimento.count(),
  })

  it('catálogo incompleto: falha antes de gravar qualquer coisa', async () => {
    await prepararBase()
    const jabo = await prisma.variante.findFirstOrThrow({
      where: { modelo: { tipoPeca: { nome: 'Jabô' } } },
      select: { id: true, cor: true },
    })
    await prisma.variante.update({ where: { id: jabo.id }, data: { cor: 'Cinza' } })
    try {
      await expect(semearAlmoxarifado(servicos, 'test')).rejects.toThrow(
        'Variante do catálogo de exemplo não encontrada',
      )
      expect(await contagens()).toEqual({
        locais: 0,
        fornecedores: 0,
        lotes: 0,
        unidades: 0,
        saldos: 0,
        movimentos: 0,
      })
    } finally {
      await prisma.variante.update({ where: { id: jabo.id }, data: { cor: jabo.cor } })
    }
  })

  it('cria o almoxarifado de exemplo, é idempotente e termina consistente', async () => {
    await prepararBase()
    const primeira = await semearAlmoxarifado(servicos, 'test')
    expect(primeira.criado).toBe(true)
    expect(primeira.locais).toBe(9)
    expect(primeira.fornecedores).toBe(3)
    expect(primeira.lotes).toBe(3)
    expect(primeira.unidades).toBeGreaterThanOrEqual(45)
    expect(primeira.pecasEmSaldo).toBeGreaterThanOrEqual(90)
    expect(primeira.movimentos).toBeGreaterThanOrEqual(120)
    expect(primeira.fotos).toBe(2)
    expect(primeira.avisos).toEqual([])
    expect(await verificarConsistencia(prisma)).toEqual({ ok: true, divergencias: [] })

    // história: duas becas na fila de reavaliação, uma extraviada e baixadas
    const naFila = await prisma.unidade.count({ where: { usos: { gte: 10 } } })
    expect(naFila).toBe(3)
    expect(await prisma.unidade.count({ where: { status: 'EXTRAVIADA' } })).toBe(1)
    expect(await prisma.unidade.count({ where: { status: 'BAIXADA' } })).toBe(3)
    const antes = await contagens()

    const segunda = await semearAlmoxarifado(servicos, 'test')
    expect(segunda.criado).toBe(false)
    expect(await contagens()).toEqual(antes)
  })

  it('recusa rodar em produção', async () => {
    await expect(semearAlmoxarifado(servicos, 'production')).rejects.toThrow(
      'O almoxarifado de exemplo não roda em produção.',
    )
  })
})
