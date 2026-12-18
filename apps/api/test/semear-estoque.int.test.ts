import type { NestExpressApplication } from '@nestjs/platform-express'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { AlmoxarifadoService } from '../src/almoxarifado/almoxarifado.service'
import { verificarConsistencia } from '../src/almoxarifado/consistencia'
import { FornecedoresService } from '../src/almoxarifado/fornecedores.service'
import { LocaisService } from '../src/almoxarifado/locais.service'
import { LotesService } from '../src/almoxarifado/lotes.service'
import { semearAlmoxarifado } from '../src/almoxarifado/semear-almoxarifado'
import { ArquivosService } from '../src/arquivos/arquivos.service'
import { semearCatalogo } from '../src/catalogo/semear-catalogo'
import { semearEstoque, type ServicosDoSeedEstoque } from '../src/estoque/semear-estoque'
import { situacaoDosMinimos, soAlertas } from '../src/insights/minimos'
import { AprovacaoService } from '../src/inventario/aprovacao.service'
import { ContagensService } from '../src/inventario/contagens.service'
import { PrismaService } from '../src/prisma/prisma.service'
import { conferirConsistencia, mover } from './almoxarifado-util'
import { criarApp, criarUsuario } from './helpers'

describe('semearEstoque', () => {
  let app: NestExpressApplication
  let prisma: PrismaService
  let servicos: ServicosDoSeedEstoque

  beforeAll(async () => {
    app = await criarApp()
    prisma = app.get(PrismaService)
    servicos = {
      prisma,
      contagens: app.get(ContagensService),
      aprovacao: app.get(AprovacaoService),
    }
  })
  afterAll(async () => {
    await app.close()
  })
  afterEach(async () => {
    await conferirConsistencia(app)
  })

  const prepararBase = async () => {
    await criarUsuario(app, { email: 'seed@exemplo.local' })
    await semearCatalogo(prisma)
    await semearAlmoxarifado(
      {
        prisma,
        locais: app.get(LocaisService),
        fornecedores: app.get(FornecedoresService),
        lotes: app.get(LotesService),
        almoxarifado: app.get(AlmoxarifadoService),
        arquivos: app.get(ArquivosService),
      },
      'test',
    )
  }

  const totais = async () => ({
    contagens: await prisma.contagem.count(),
    itens: await prisma.contagemItem.count(),
    movimentos: await prisma.movimento.count(),
    minimos: await prisma.variante.count({ where: { estoqueMinimo: { not: null } } }),
  })

  it('cria as contagens e os mínimos de exemplo, é idempotente e termina consistente', async () => {
    await prepararBase()
    const primeira = await semearEstoque(servicos, 'test')
    expect(primeira).toEqual({ criado: true, contagens: 3, minimos: 6, abaixoDoMinimo: 3 })
    expect(await verificarConsistencia(prisma)).toEqual({ ok: true, divergencias: [] })

    const porStatus = await prisma.contagem.findMany({
      orderBy: { numero: 'asc' },
      select: { status: true, cega: true },
    })
    expect(porStatus).toEqual([
      { status: 'CANCELADA', cega: true },
      { status: 'APROVADA', cega: false },
      { status: 'ABERTA', cega: true },
    ])
    const aprovada = await prisma.contagem.findFirstOrThrow({ where: { status: 'APROVADA' } })
    const situacoes = await prisma.contagemItem.groupBy({
      by: ['situacao'],
      where: { contagemId: aprovada.id, situacao: { not: 'OK' } },
      _count: true,
    })
    expect(Object.fromEntries(situacoes.map((s) => [s.situacao, s._count]))).toEqual({
      FALTA: 1,
      LOCAL: 1,
      SOBRA: 1,
    })
    const sobra = await prisma.contagemItem.findFirstOrThrow({
      where: { contagemId: aprovada.id, situacao: 'SOBRA' },
      select: { unidadeId: true, qtdContada: true },
    })
    expect(sobra).toEqual({ unidadeId: null, qtdContada: 2 })
    const aberta = await prisma.contagem.findFirstOrThrow({ where: { status: 'ABERTA' } })
    expect(
      await prisma.contagemItem.count({
        where: { contagemId: aberta.id, unidadeId: { not: null }, qtdContada: 1 },
      }),
    ).toBe(5)
    expect(soAlertas(await situacaoDosMinimos(prisma))).toHaveLength(3)

    const antes = await totais()
    const segunda = await semearEstoque(servicos, 'test')
    expect(segunda.criado).toBe(false)
    expect(await totais()).toEqual(antes)
  })

  it('base sem as peças dos exemplos falha antes de escrever (F3-REV-17)', async () => {
    await prepararBase()
    const araraB = await prisma.local.findFirstOrThrow({ where: { nome: 'Arara B' } })
    const naB = await prisma.unidade.findMany({
      where: { localId: araraB.id, status: 'DISPONIVEL' },
      select: { id: true },
    })
    const admin = await prisma.usuario.findFirstOrThrow({ where: { papel: 'ADMIN' } })
    await mover(app, admin.id, {
      tipo: 'ENVIO_HIGIENIZACAO',
      unidades: naB.slice(5).map((u) => u.id),
      saldos: [],
      parametros: {},
      motivo: null,
      fotoIds: [],
    })
    await expect(semearEstoque(servicos, 'test')).rejects.toThrow('seis peças disponíveis')
    expect(await prisma.contagem.count()).toBe(0)
  })

  it('recusa rodar em produção', async () => {
    await expect(semearEstoque(servicos, 'production')).rejects.toThrow(
      'O estoque de exemplo não roda em produção.',
    )
  })
})
