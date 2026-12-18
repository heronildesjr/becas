import type { NestExpressApplication } from '@nestjs/platform-express'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  codigoGeradoValido,
  type AlvoSaldo,
  type ParametrosMovimento,
  type TipoMovimento,
  type TipoMovimentoManual,
} from '@becas/shared'
import { AlmoxarifadoService } from '../src/almoxarifado/almoxarifado.service'
import { PrismaService } from '../src/prisma/prisma.service'
import {
  conferirConsistencia,
  criarCenario,
  darEntrada,
  estoqueDe,
  mover,
  type Cenario,
} from './almoxarifado-util'
import { criarApp } from './helpers'

describe('almoxarifado: movimentar', () => {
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

  /** Operação manual sobre unidades. */
  const naUnidade = (
    tipo: TipoMovimentoManual,
    unidades: string[],
    parametros: ParametrosMovimento = {},
    motivo: string | null = null,
  ) => mover(app, c.usuarioId, { tipo, unidades, saldos: [], parametros, motivo, fotoIds: [] })

  /** Operação manual sobre um balde de quantidade. */
  const noSaldo = (
    tipo: TipoMovimentoManual,
    alvo: Partial<AlvoSaldo> & { qtd: number },
    parametros: ParametrosMovimento = {},
    motivo: string | null = null,
  ) =>
    mover(app, c.usuarioId, {
      tipo,
      unidades: [],
      saldos: [
        {
          varianteId: c.quantidade,
          condicao: 'NOVA',
          statusDe: 'DISPONIVEL',
          localDeId: c.salaA,
          ...alvo,
        },
      ],
      parametros,
      motivo,
      fotoIds: [],
    })

  const unidade = (id: string) => prisma().unidade.findUniqueOrThrow({ where: { id } })
  const estadoDe = async (id: string) => {
    const u = await unidade(id)
    return { condicao: u.condicao, status: u.status, localId: u.localId, usos: u.usos }
  }
  const tiposDoLivro = async (unidadeId: string) =>
    (await prisma().movimento.findMany({ where: { unidadeId }, orderBy: { seq: 'asc' } })).map(
      (m) => m.tipo,
    )

  describe('entradas', () => {
    it('compra de unidades: código gerado com dígito verificador, custo e data herdados', async () => {
      const r = await darEntrada(app, c, {
        varianteId: c.unitaria,
        localId: c.salaA,
        qtd: 3,
        custoUnit: 8500,
      })
      expect(r.unidadesCriadas).toHaveLength(3)
      expect(r.movimentos).toBe(3)
      expect(r.unidadesCriadas.map((u) => u.codigo)).toEqual(['B0000018', 'B0000026', 'B0000034'])
      for (const { codigo } of r.unidadesCriadas) expect(codigoGeradoValido(codigo)).toBe(true)

      const { unidades } = await estoqueDe(app, c.unitaria)
      expect(unidades).toHaveLength(3)
      for (const u of unidades) {
        expect(u).toMatchObject({
          condicao: 'NOVA',
          status: 'DISPONIVEL',
          localId: c.salaA,
          custo: 8500,
          usos: 0,
          usosNaUltimaAvaliacao: 0,
        })
        expect(u.adquiridaEm.toISOString().slice(0, 10)).toBe('2026-01-10')
      }
      const livro = await prisma().movimento.findMany({ orderBy: { seq: 'asc' } })
      expect(new Set(livro.map((m) => m.operacaoId))).toEqual(new Set([r.operacaoId]))
      expect(livro[0]).toMatchObject({
        tipo: 'ENTRADA_COMPRA',
        qtd: 1,
        condicaoDe: null,
        statusDe: null,
        localDeId: null,
        condicaoPara: 'NOVA',
        statusPara: 'DISPONIVEL',
        localParaId: c.salaA,
      })
    })

    it('acervo legado: código da própria peça e condição avaliada', async () => {
      const r = await darEntrada(app, c, {
        varianteId: c.unitaria,
        localId: c.salaA,
        qtd: 2,
        tipo: 'ENTRADA_LEGADO',
        condicao: 'USADA',
        codigos: ['AC-0412', 'AC-0413'],
      })
      expect(r.unidadesCriadas.map((u) => u.codigo)).toEqual(['AC-0412', 'AC-0413'])
      const { unidades } = await estoqueDe(app, c.unitaria)
      expect(unidades.map((u) => u.condicao)).toEqual(['USADA', 'USADA'])
      const tipos = await prisma().movimento.findMany({ select: { tipo: true } })
      expect(new Set(tipos.map((t) => t.tipo))).toEqual(new Set(['ENTRADA_LEGADO']))
    })

    it('peças por quantidade: um movimento e um balde', async () => {
      const r = await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 40 })
      expect(r.unidadesCriadas).toEqual([])
      expect(r.movimentos).toBe(1)
      const { saldos, unidades } = await estoqueDe(app, c.quantidade)
      expect(unidades).toEqual([])
      expect(saldos).toMatchObject([{ condicao: 'NOVA', localId: c.salaA, qtd: 40 }])
      const livro = await prisma().movimento.findMany()
      expect(livro).toMatchObject([{ unidadeId: null, qtd: 40, tipo: 'ENTRADA_COMPRA' }])
    })

    it('entrada sucessiva soma no mesmo balde', async () => {
      await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 10 })
      await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 5 })
      expect((await estoqueDe(app, c.quantidade)).saldos).toMatchObject([{ qtd: 15 }])
    })
  })

  describe('os 14 tipos em unidade', () => {
    it('percorre o ciclo inteiro e cada passo deixa o estado e o livro certos', async () => {
      const entrada = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 1 })
      const id = entrada.unidadesCriadas[0]?.id ?? ''
      const livro = () =>
        prisma().movimento.findMany({ where: { unidadeId: id }, orderBy: { seq: 'asc' } })
      const ultimo = async () => (await livro()).at(-1)

      await naUnidade('SAIDA', [id], { destino: 'SEPARADA' })
      expect(await estadoDe(id)).toEqual({
        condicao: 'NOVA',
        status: 'SEPARADA',
        localId: c.salaA,
        usos: 0,
      })

      // desistir da separação não é uso e não muda a condição
      await naUnidade('RETORNO', [id], { destino: 'DISPONIVEL', localParaId: c.salaB })
      expect(await estadoDe(id)).toEqual({
        condicao: 'NOVA',
        status: 'DISPONIVEL',
        localId: c.salaB,
        usos: 0,
      })

      await naUnidade('TRANSFERENCIA_LOCAL', [id], { localParaId: c.salaA })
      expect(await ultimo()).toMatchObject({ localDeId: c.salaB, localParaId: c.salaA })

      await naUnidade('SAIDA', [id], { destino: 'EM_USO' })
      expect(await estadoDe(id)).toEqual({
        condicao: 'NOVA',
        status: 'EM_USO',
        localId: null,
        usos: 0,
      })

      // primeiro uso concluído: nova vira seminova e conta um uso
      await naUnidade('RETORNO', [id], { destino: 'HIGIENIZACAO' })
      expect(await estadoDe(id)).toEqual({
        condicao: 'SEMINOVA',
        status: 'HIGIENIZACAO',
        localId: null,
        usos: 1,
      })
      expect(await ultimo()).toMatchObject({ condicaoDe: 'NOVA', condicaoPara: 'SEMINOVA' })

      await naUnidade('RETORNO_HIGIENIZACAO', [id], { localParaId: c.salaB })
      expect((await estadoDe(id)).status).toBe('DISPONIVEL')

      await naUnidade('ENVIO_HIGIENIZACAO', [id])
      expect(await estadoDe(id)).toMatchObject({ status: 'HIGIENIZACAO', localId: null })

      await naUnidade('ENVIO_MANUTENCAO', [id], {}, 'Costura aberta na barra')
      expect((await estadoDe(id)).status).toBe('MANUTENCAO')

      await naUnidade('MUDANCA_CONDICAO', [id], { condicaoPara: 'USADA' }, 'Desgaste da barra')
      let u = await unidade(id)
      expect(u).toMatchObject({
        condicao: 'USADA',
        status: 'MANUTENCAO',
        usos: 1,
        usosNaUltimaAvaliacao: 1,
      })

      await naUnidade('RESTAURACAO', [id], { condicaoPara: 'SEMINOVA' }, 'Barra refeita')
      expect((await estadoDe(id)).condicao).toBe('SEMINOVA')

      await naUnidade('RETORNO_MANUTENCAO', [id], { localParaId: c.salaA })
      expect(await estadoDe(id)).toMatchObject({ status: 'DISPONIVEL', localId: c.salaA })

      await naUnidade('SAIDA', [id], { destino: 'EM_USO' })
      await naUnidade('EXTRAVIO', [id], {}, 'Não voltou da formatura')
      expect(await estadoDe(id)).toMatchObject({ status: 'EXTRAVIADA', localId: null })

      // contagem de inventário acha a peça de volta, e depois ela some de novo
      const ajuste = (comando: Parameters<AlmoxarifadoService['movimentar']>[0]) =>
        app
          .get(AlmoxarifadoService)
          .movimentar(comando, { usuarioId: c.usuarioId, origemRef: 'contagem:1' })
      await ajuste({
        tipo: 'AJUSTE_INVENTARIO',
        faltas: { unidades: [], saldos: [] },
        sobras: { unidades: [{ unidadeId: id, localParaId: c.salaB }], saldos: [] },
      })
      expect(await estadoDe(id)).toMatchObject({ status: 'DISPONIVEL', localId: c.salaB })
      await ajuste({
        tipo: 'AJUSTE_INVENTARIO',
        faltas: { unidades: [id], saldos: [] },
        sobras: { unidades: [], saldos: [] },
      })
      expect(await estadoDe(id)).toMatchObject({ status: 'EXTRAVIADA', localId: null })
      expect(await ultimo()).toMatchObject({ tipo: 'AJUSTE_INVENTARIO', origemRef: 'contagem:1' })

      await mover(app, c.usuarioId, {
        tipo: 'BAIXA',
        unidades: [id],
        saldos: [],
        motivoBaixa: 'EXTRAVIO',
        motivo: 'Dada como perdida',
        fotoIds: [],
      })
      u = await unidade(id)
      expect(u).toMatchObject({ status: 'BAIXADA', localId: null })
      expect(await ultimo()).toMatchObject({
        tipo: 'BAIXA',
        motivoBaixa: 'EXTRAVIO',
        statusPara: 'BAIXADA',
      })

      const tipos = new Set<TipoMovimento>(await tiposDoLivro(id))
      // a entrada legada é coberta no teste de acervo; aqui cada um dos outros 13 aparece
      expect(tipos).toEqual(
        new Set<TipoMovimento>([
          'ENTRADA_COMPRA',
          'SAIDA',
          'RETORNO',
          'TRANSFERENCIA_LOCAL',
          'MUDANCA_CONDICAO',
          'RESTAURACAO',
          'ENVIO_HIGIENIZACAO',
          'RETORNO_HIGIENIZACAO',
          'ENVIO_MANUTENCAO',
          'RETORNO_MANUTENCAO',
          'AJUSTE_INVENTARIO',
          'EXTRAVIO',
          'BAIXA',
        ]),
      )
    })

    it('uma operação em lote usa um operacaoId só e atualiza todas as peças', async () => {
      const entrada = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 5 })
      const ids = entrada.unidadesCriadas.map((x) => x.id)
      const r = await naUnidade('TRANSFERENCIA_LOCAL', ids, { localParaId: c.salaB })
      expect(r).toMatchObject({ movimentos: 5, unidadesCriadas: [] })
      const livro = await prisma().movimento.findMany({ where: { tipo: 'TRANSFERENCIA_LOCAL' } })
      expect(livro).toHaveLength(5)
      expect(new Set(livro.map((m) => m.operacaoId))).toEqual(new Set([r.operacaoId]))
      expect(new Set(livro.map((m) => m.usuarioId))).toEqual(new Set([c.usuarioId]))
      for (const u of (await estoqueDe(app, c.unitaria)).unidades) expect(u.localId).toBe(c.salaB)
    })

    it('tudo ou nada: uma peça inválida entre dez não grava nenhuma', async () => {
      const entrada = await darEntrada(app, c, {
        varianteId: c.unitaria,
        localId: c.salaA,
        qtd: 10,
      })
      const ids = entrada.unidadesCriadas.map((x) => x.id)
      // a sétima já está em uso: não pode ser transferida
      await naUnidade('SAIDA', [ids[6] ?? ''], { destino: 'EM_USO' })
      const antes = await prisma().movimento.count()

      const erro = await naUnidade('TRANSFERENCIA_LOCAL', ids, { localParaId: c.salaB }).then(
        () => null,
        (e: unknown) => e,
      )
      expect(erro).toMatchObject({ codigo: 'CONFLITO' })
      expect((erro as { detalhes: { path: string; message: string }[] }).detalhes).toEqual([
        {
          path: 'unidades.6',
          message: `${entrada.unidadesCriadas[6]?.codigo} está Em uso: só pode retornar ou ser dada como extraviada.`,
        },
      ])
      expect(await prisma().movimento.count()).toBe(antes)
      const outras = (await estoqueDe(app, c.unitaria)).unidades.filter(
        (u) => u.status === 'DISPONIVEL',
      )
      expect(outras).toHaveLength(9)
      for (const u of outras) expect(u.localId).toBe(c.salaA)
    })

    it('junta as falhas de várias peças num único erro', async () => {
      const entrada = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 3 })
      const ids = entrada.unidadesCriadas.map((x) => x.id)
      await naUnidade('SAIDA', [ids[0] ?? '', ids[2] ?? ''], { destino: 'EM_USO' })
      const erro = await naUnidade('TRANSFERENCIA_LOCAL', ids, { localParaId: c.salaB }).then(
        () => null,
        (e: unknown) => e,
      )
      const paths = (erro as { detalhes: { path: string }[] }).detalhes.map((d) => d.path)
      expect(paths).toEqual(['unidades.0', 'unidades.2'])
    })
  })

  describe('os 14 tipos em saldo', () => {
    const baldes = async () => {
      const { saldos, fora } = await estoqueDe(app, c.quantidade)
      const mapa: Record<string, number> = {}
      for (const s of saldos) mapa[`${s.condicao}@${s.localId === c.salaA ? 'A' : 'B'}`] = s.qtd
      for (const f of fora) mapa[`${f.condicao}#${f.status}`] = f.qtd
      return mapa
    }

    it('percorre o ciclo e as projeções acompanham o livro', async () => {
      await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 10 })
      expect(await baldes()).toEqual({ 'NOVA@A': 10 })

      await noSaldo('SAIDA', { qtd: 4 }, { destino: 'EM_USO' })
      expect(await baldes()).toEqual({ 'NOVA@A': 6, 'NOVA#EM_USO': 4 })

      // retorno: a peça nova vira seminova
      await noSaldo(
        'RETORNO',
        { qtd: 3, statusDe: 'EM_USO', localDeId: null },
        { destino: 'HIGIENIZACAO' },
      )
      expect(await baldes()).toEqual({ 'NOVA@A': 6, 'NOVA#EM_USO': 1, 'SEMINOVA#HIGIENIZACAO': 3 })

      await noSaldo(
        'RETORNO',
        { qtd: 1, statusDe: 'EM_USO', localDeId: null },
        { destino: 'DISPONIVEL', localParaId: c.salaB },
      )
      expect(await baldes()).toEqual({ 'NOVA@A': 6, 'SEMINOVA@B': 1, 'SEMINOVA#HIGIENIZACAO': 3 })

      await noSaldo(
        'RETORNO_HIGIENIZACAO',
        { qtd: 2, condicao: 'SEMINOVA', statusDe: 'HIGIENIZACAO', localDeId: null },
        { localParaId: c.salaA },
      )
      expect(await baldes()).toEqual({
        'NOVA@A': 6,
        'SEMINOVA@A': 2,
        'SEMINOVA@B': 1,
        'SEMINOVA#HIGIENIZACAO': 1,
      })

      await noSaldo(
        'TRANSFERENCIA_LOCAL',
        { qtd: 2, condicao: 'SEMINOVA' },
        { localParaId: c.salaB },
      )
      expect(await baldes()).toEqual({ 'NOVA@A': 6, 'SEMINOVA@B': 3, 'SEMINOVA#HIGIENIZACAO': 1 })

      await noSaldo('ENVIO_HIGIENIZACAO', { qtd: 1 })
      await noSaldo(
        'ENVIO_MANUTENCAO',
        { qtd: 1, condicao: 'SEMINOVA', statusDe: 'HIGIENIZACAO', localDeId: null },
        {},
        'Ajuste do elástico',
      )
      await noSaldo('ENVIO_MANUTENCAO', { qtd: 1 }, {}, 'Botão solto')
      expect(await baldes()).toEqual({
        'NOVA@A': 4,
        'SEMINOVA@B': 3,
        'NOVA#HIGIENIZACAO': 1,
        'SEMINOVA#MANUTENCAO': 1,
        'NOVA#MANUTENCAO': 1,
      })

      await noSaldo('MUDANCA_CONDICAO', { qtd: 2 }, { condicaoPara: 'USADA' }, 'Marcas de uso')
      await noSaldo(
        'RESTAURACAO',
        { qtd: 1, condicao: 'USADA' },
        { condicaoPara: 'SEMINOVA' },
        'Lavagem especial',
      )
      await noSaldo(
        'RETORNO_MANUTENCAO',
        { qtd: 1, statusDe: 'MANUTENCAO', localDeId: null },
        { localParaId: c.salaB },
      )
      await noSaldo(
        'EXTRAVIO',
        { qtd: 1, statusDe: 'HIGIENIZACAO', localDeId: null },
        {},
        'Sumiu na lavanderia',
      )
      expect(await baldes()).toEqual({
        'NOVA@A': 2,
        'USADA@A': 1,
        'SEMINOVA@A': 1,
        'SEMINOVA@B': 3,
        'NOVA@B': 1,
        'SEMINOVA#MANUTENCAO': 1,
      })

      // contagem: falta uma peça na prateleira e sobram duas usadas na outra sala
      await app.get(AlmoxarifadoService).movimentar(
        {
          tipo: 'AJUSTE_INVENTARIO',
          faltas: {
            unidades: [],
            saldos: [
              {
                varianteId: c.quantidade,
                condicao: 'NOVA',
                statusDe: 'DISPONIVEL',
                localDeId: c.salaA,
                qtd: 1,
              },
            ],
          },
          sobras: {
            unidades: [],
            saldos: [{ varianteId: c.quantidade, condicao: 'USADA', localParaId: c.salaB, qtd: 2 }],
          },
        },
        { usuarioId: c.usuarioId, origemRef: 'contagem:2' },
      )
      await mover(app, c.usuarioId, {
        tipo: 'BAIXA',
        unidades: [],
        saldos: [
          {
            varianteId: c.quantidade,
            condicao: 'SEMINOVA',
            statusDe: 'MANUTENCAO',
            localDeId: null,
            qtd: 1,
          },
        ],
        motivoBaixa: 'DESGASTE',
        motivo: null,
        fotoIds: [],
      })
      expect(await baldes()).toEqual({
        'NOVA@A': 1,
        'USADA@A': 1,
        'SEMINOVA@A': 1,
        'SEMINOVA@B': 3,
        'NOVA@B': 1,
        'USADA@B': 2,
      })

      const tipos = new Set(
        (await prisma().movimento.findMany({ select: { tipo: true } })).map((m) => m.tipo),
      )
      expect(tipos).toEqual(
        new Set<TipoMovimento>([
          'ENTRADA_COMPRA',
          'SAIDA',
          'RETORNO',
          'TRANSFERENCIA_LOCAL',
          'MUDANCA_CONDICAO',
          'RESTAURACAO',
          'ENVIO_HIGIENIZACAO',
          'RETORNO_HIGIENIZACAO',
          'ENVIO_MANUTENCAO',
          'RETORNO_MANUTENCAO',
          'AJUSTE_INVENTARIO',
          'EXTRAVIO',
          'BAIXA',
        ]),
      )
    })

    it('saldo insuficiente: 409 com a quantidade no path e a mensagem do plano', async () => {
      await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 4 })
      const erro = await noSaldo('SAIDA', { qtd: 6 }, { destino: 'EM_USO' }).then(
        () => null,
        (e: unknown) => e,
      )
      expect(erro).toMatchObject({
        codigo: 'CONFLITO',
        detalhes: [
          { path: 'saldos.0.qtd', message: 'Saldo insuficiente: há 4 em Sala A, o pedido é de 6.' },
        ],
      })
      expect((await estoqueDe(app, c.quantidade)).saldos).toMatchObject([{ qtd: 4 }])
    })

    it('alvos iguais são somados antes da conferência', async () => {
      await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 5 })
      const alvo: AlvoSaldo = {
        varianteId: c.quantidade,
        condicao: 'NOVA',
        statusDe: 'DISPONIVEL',
        localDeId: c.salaA,
        qtd: 3,
      }
      const erro = await mover(app, c.usuarioId, {
        tipo: 'SAIDA',
        unidades: [],
        saldos: [alvo, alvo],
        parametros: { destino: 'EM_USO' },
        motivo: null,
        fotoIds: [],
      }).then(
        () => null,
        (e: unknown) => e,
      )
      expect(erro).toMatchObject({ codigo: 'CONFLITO', detalhes: [{ path: 'saldos.0.qtd' }] })
      const ok = await mover(app, c.usuarioId, {
        tipo: 'SAIDA',
        unidades: [],
        saldos: [
          { ...alvo, qtd: 2 },
          { ...alvo, qtd: 3 },
        ],
        parametros: { destino: 'EM_USO' },
        motivo: null,
        fotoIds: [],
      })
      expect(ok.movimentos).toBe(1)
      expect((await estoqueDe(app, c.quantidade)).fora).toMatchObject([
        { status: 'EM_USO', qtd: 5 },
      ])
    })

    it('mistura unidades e saldos numa operação só, tudo ou nada', async () => {
      const u = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 1 })
      await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 2 })
      const alvo = (qtd: number): AlvoSaldo => ({
        varianteId: c.quantidade,
        condicao: 'NOVA',
        statusDe: 'DISPONIVEL',
        localDeId: c.salaA,
        qtd,
      })
      const comando = (qtd: number) => ({
        tipo: 'TRANSFERENCIA_LOCAL' as const,
        unidades: [u.unidadesCriadas[0]?.id ?? ''],
        saldos: [alvo(qtd)],
        parametros: { localParaId: c.salaB },
        motivo: null,
        fotoIds: [],
      })
      await expect(mover(app, c.usuarioId, comando(3))).rejects.toMatchObject({
        codigo: 'CONFLITO',
      })
      expect((await estoqueDe(app, c.unitaria)).unidades[0]?.localId).toBe(c.salaA)
      const ok = await mover(app, c.usuarioId, comando(2))
      expect(ok.movimentos).toBe(2)
      expect((await estoqueDe(app, c.unitaria)).unidades[0]?.localId).toBe(c.salaB)
    })
  })

  describe('referências e locais', () => {
    it('unidade que não existe e variante que não existe são 400 no path do alvo', async () => {
      const inexistente = '019a0000-0000-7000-8000-000000000000'
      const u = await naUnidade('SAIDA', [inexistente], { destino: 'EM_USO' }).then(
        () => null,
        (e: unknown) => e,
      )
      expect(u).toMatchObject({
        codigo: 'VALIDACAO',
        detalhes: [{ path: 'unidades.0', message: 'Unidade não encontrada.' }],
      })
      const s = await noSaldo(
        'SAIDA',
        { qtd: 1, varianteId: inexistente },
        { destino: 'EM_USO' },
      ).then(
        () => null,
        (e: unknown) => e,
      )
      expect(s).toMatchObject({ codigo: 'VALIDACAO', detalhes: [{ path: 'saldos.0' }] })
    })

    it('local de destino que não existe é 400; inativo é 409', async () => {
      const entrada = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 1 })
      const id = entrada.unidadesCriadas[0]?.id ?? ''
      const erro400 = await naUnidade('TRANSFERENCIA_LOCAL', [id], {
        localParaId: '019a0000-0000-7000-8000-000000000000',
      }).then(
        () => null,
        (e: unknown) => e,
      )
      expect(erro400).toMatchObject({ codigo: 'VALIDACAO', detalhes: [{ path: 'localParaId' }] })

      await prisma().local.update({ where: { id: c.salaB }, data: { ativo: false } })
      const erro409 = await naUnidade('TRANSFERENCIA_LOCAL', [id], { localParaId: c.salaB }).then(
        () => null,
        (e: unknown) => e,
      )
      expect(erro409).toMatchObject({
        codigo: 'CONFLITO',
        detalhes: [
          { path: 'localParaId', message: 'O local Sala B está inativo. Escolha outro local.' },
        ],
      })
    })

    it('local ativo dentro de um ramo inativo também é recusado', async () => {
      const entrada = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 1 })
      const filho = await prisma().local.create({
        data: { nome: 'Arara', nomeChave: 'arara', tipo: 'ARARA', paiId: c.salaB },
      })
      await prisma().local.update({ where: { id: c.salaB }, data: { ativo: false } })
      await expect(
        naUnidade('TRANSFERENCIA_LOCAL', [entrada.unidadesCriadas[0]?.id ?? ''], {
          localParaId: filho.id,
        }),
      ).rejects.toMatchObject({ codigo: 'CONFLITO' })
    })

    it('transferir para o local em que a peça já está é 409', async () => {
      const entrada = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 1 })
      await expect(
        naUnidade('TRANSFERENCIA_LOCAL', [entrada.unidadesCriadas[0]?.id ?? ''], {
          localParaId: c.salaA,
        }),
      ).rejects.toMatchObject({ codigo: 'CONFLITO', detalhes: [{ path: 'unidades.0' }] })
    })

    it('entrada em variante ou local inativos, e em local que não existe, não grava nada', async () => {
      await prisma().variante.update({ where: { id: c.unitaria }, data: { ativo: false } })
      await expect(
        darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 1 }),
      ).rejects.toMatchObject({
        codigo: 'CONFLITO',
        detalhes: [{ path: 'itens.0.varianteId' }],
      })
      await prisma().local.update({ where: { id: c.salaA }, data: { ativo: false } })
      await expect(
        darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 1 }),
      ).rejects.toMatchObject({
        codigo: 'CONFLITO',
        detalhes: [{ path: 'itens.0.localId' }],
      })
      expect(await prisma().movimento.count()).toBe(0)
      expect(await prisma().unidade.count()).toBe(0)
    })
  })

  describe('transação do chamador', () => {
    it('com contexto.tx roda na transação dele: o que o chamador desfaz, some', async () => {
      const marca = new Error('desfaz')
      await expect(
        prisma().$transaction(async (tx) => {
          const motor = app.get(AlmoxarifadoService)
          const lote = await tx.loteEntrada.create({
            data: {
              tipo: 'COMPRA',
              data: new Date('2026-01-10T00:00:00.000Z'),
              criadoPorId: c.usuarioId,
              itens: {
                create: {
                  ordem: 0,
                  varianteId: c.quantidade,
                  condicao: 'NOVA',
                  localId: c.salaA,
                  qtd: 3,
                },
              },
            },
            include: { itens: true },
          })
          await motor.movimentar(
            {
              tipo: 'ENTRADA_COMPRA',
              itens: [
                {
                  loteItemId: lote.itens[0]?.id ?? '',
                  varianteId: c.quantidade,
                  rastreioEsperado: 'QUANTIDADE',
                  condicao: 'NOVA',
                  localId: c.salaA,
                  qtd: 3,
                  custoUnit: null,
                  adquiridaEm: '2026-01-10',
                  codigos: null,
                  corrigeBaixaId: null,
                },
              ],
            },
            { usuarioId: c.usuarioId, tx },
          )
          throw marca
        }),
      ).rejects.toBe(marca)
      expect(await prisma().movimento.count()).toBe(0)
      expect((await estoqueDe(app, c.quantidade)).saldos).toEqual([])
    })
  })

  it('o relógio do movimento é o do servidor, e contexto.em só serve a seed e testes', async () => {
    const passado = new Date('2026-02-01T12:00:00.000Z')
    await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 1, em: passado })
    const [m] = await prisma().movimento.findMany()
    expect(m?.em.toISOString()).toBe(passado.toISOString())
    const antes = Date.now()
    await noSaldo('SAIDA', { qtd: 1 }, { destino: 'EM_USO' })
    const recente = await prisma().movimento.findFirstOrThrow({ where: { tipo: 'SAIDA' } })
    expect(recente.em.getTime()).toBeGreaterThanOrEqual(antes - 5)
  })
})
