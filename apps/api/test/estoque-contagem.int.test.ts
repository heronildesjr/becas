import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import type {
  Contagem,
  ContagemResumo,
  ItemContagem,
  Paginado,
  ResultadoLeituras,
} from '@becas/shared'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { AlmoxarifadoService } from '../src/almoxarifado/almoxarifado.service'
import { PrismaService } from '../src/prisma/prisma.service'
import { conferirConsistencia, criarLocal, darEntrada, mover } from './almoxarifado-util'
import { sessaoDe } from './catalogo-util'
import { criarApp } from './helpers'
import {
  abrirContagem,
  codigoDe,
  criarCenarioInventario,
  detalhesDe,
  itensDe,
  rotasDeContagem,
  type CenarioInventario,
  type Rotas,
} from './estoque-util'

describe('estoque: contagem de inventário', () => {
  let app: NestExpressApplication
  let c: CenarioInventario
  let admin: string
  let almoxarife: string
  let rotas: Rotas
  const prisma = () => app.get(PrismaService)

  beforeAll(async () => {
    app = await criarApp()
    rotas = rotasDeContagem(app)
  })
  afterAll(async () => {
    await app.close()
  })
  beforeEach(async () => {
    admin = await sessaoDe(app, 'ADMIN')
    almoxarife = await sessaoDe(app, 'ALMOXARIFE')
    c = await criarCenarioInventario(app)
  })
  afterEach(async () => {
    await conferirConsistencia(app)
  })

  describe('abertura e retrato', () => {
    it('por local inclui os descendentes; o retrato traz unidades e baldes com saldo', async () => {
      const contagem = await abrirContagem(rotas, admin, { localId: c.sala, cega: false })
      expect(contagem).toMatchObject({
        numero: 1,
        status: 'ABERTA',
        cega: false,
        escopo: { local: { id: c.sala, caminho: 'Sala do acervo' }, tipoPeca: null },
        progresso: { unidadesEsperadas: 5, baldesEsperados: 2, unidadesLidas: 0 },
      })
      const itens = await itensDe(rotas, admin, contagem.id)
      expect(
        itens
          .filter((i) => i.unidade !== null)
          .map((i) => i.unidade?.id)
          .sort(),
      ).toEqual([...c.becasA, c.becaB, c.capeloA].sort())
      const baldes = itens.filter((i) => i.unidade === null)
      expect(baldes.map((b) => [b.local?.caminho, b.condicao, b.qtdSistema]).sort()).toEqual([
        ['Sala do acervo > Arara A', 'NOVA', 10],
        ['Sala do acervo > Arara B', 'USADA', 5],
      ])
    })

    it('por tipo e pelos dois juntos', async () => {
      const porTipo = await abrirContagem(rotas, admin, { tipoPecaId: c.tipoBeca, cega: false })
      expect(porTipo.progresso).toMatchObject({ unidadesEsperadas: 4, baldesEsperados: 0 })
      expect(porTipo.escopo.local).toBeNull()
      await rotas.cancelar(admin, porTipo.id)

      const dois = await abrirContagem(rotas, admin, {
        localId: c.araraA,
        tipoPecaId: c.tipoFaixa,
        cega: false,
      })
      expect(dois.progresso).toMatchObject({ unidadesEsperadas: 0, baldesEsperados: 1 })
    })

    it('só DISPONIVEL e SEPARADA entram; balde zerado não entra', async () => {
      const [emUso, separada] = c.becasA
      if (emUso === undefined || separada === undefined) throw new Error('cenário')
      await mover(app, c.usuarioId, {
        tipo: 'SAIDA',
        unidades: [emUso],
        saldos: [],
        parametros: { destino: 'EM_USO' },
        motivo: null,
        fotoIds: [],
      })
      await mover(app, c.usuarioId, {
        tipo: 'SAIDA',
        unidades: [separada],
        saldos: [],
        parametros: { destino: 'SEPARADA' },
        motivo: null,
        fotoIds: [],
      })
      await darEntrada(app, c, { varianteId: c.faixaVerde, localId: c.araraA, qtd: 2 })
      await mover(app, c.usuarioId, {
        tipo: 'SAIDA',
        unidades: [],
        saldos: [
          {
            varianteId: c.faixaVerde,
            condicao: 'NOVA',
            statusDe: 'DISPONIVEL',
            localDeId: c.araraA,
            qtd: 2,
          },
        ],
        parametros: { destino: 'EM_USO' },
        motivo: null,
        fotoIds: [],
      })
      const contagem = await abrirContagem(rotas, admin, { localId: c.araraA, cega: false })
      const itens = await itensDe(rotas, admin, contagem.id)
      const unidades = itens.flatMap((i) => (i.unidade === null ? [] : [i.unidade.id]))
      expect(unidades).toContain(separada)
      expect(unidades).not.toContain(emUso)
      expect(itens.filter((i) => i.unidade === null).map((i) => i.variante.cor)).toEqual(['Azul'])
    })

    it('o escopo fica congelado: local criado no ramo depois da abertura fica fora', async () => {
      const contagem = await abrirContagem(rotas, admin, { localId: c.sala })
      const nova = await criarLocal(app, { nome: 'Arara C', paiId: c.sala, tipo: 'ARARA' })
      const codigo = await codigoDe(app, c.becaB)
      const res = await rotas.ler(admin, contagem.id, nova.id, [codigo])
      expect(res.status).toBe(409)
      expect(detalhesDe(res)[0]?.path).toBe('localId')
      const noRamo = await rotas.ler(admin, contagem.id, c.araraB, [codigo])
      expect(noRamo.status).toBe(200)
    })

    it('escopo sobreposto dá 409 citando a outra; escopos disjuntos abrem', async () => {
      const a = await abrirContagem(rotas, admin, { localId: c.araraA })
      await abrirContagem(rotas, admin, { localId: c.araraB })
      await abrirContagem(rotas, admin, { localId: c.deposito, tipoPecaId: c.tipoBeca })
      await abrirContagem(rotas, admin, { localId: c.deposito, tipoPecaId: c.tipoFaixa })

      const sala = await rotas.abrir(admin, { localId: c.sala, tipoPecaId: null, cega: true })
      expect(sala.status).toBe(409)
      expect(detalhesDe(sala)[0]).toMatchObject({ path: 'localId' })
      expect(detalhesDe(sala)[0]?.message).toContain(`contagem ${a.numero}`)

      const soTipo = await rotas.abrir(admin, { localId: null, tipoPecaId: c.tipoFaixa })
      expect(soTipo.status).toBe(409)

      await rotas.cancelar(admin, a.id)
      await abrirContagem(rotas, admin, { localId: c.araraA, tipoPecaId: c.tipoCapelo })
    })

    it('local inexistente ou nenhum escopo dá 400; local ou tipo inativo dá 409', async () => {
      const nenhum = await rotas.abrir(admin, { localId: null, tipoPecaId: null })
      expect(nenhum.status).toBe(400)
      expect(detalhesDe(nenhum)[0]?.path).toBe('localId')
      const inexistente = await rotas.abrir(admin, {
        localId: '0198a000-0000-7000-8000-000000000000',
        tipoPecaId: null,
      })
      expect(inexistente.status).toBe(400)
      const inativo = await criarLocal(app, { nome: 'Velho', ativo: false })
      const res = await rotas.abrir(admin, { localId: inativo.id, tipoPecaId: null })
      expect(res.status).toBe(409)
      expect(detalhesDe(res)[0]?.path).toBe('localId')
      await prisma().tipoPeca.update({ where: { id: c.tipoCapelo }, data: { ativo: false } })
      const tipo = await rotas.abrir(admin, { localId: null, tipoPecaId: c.tipoCapelo })
      expect(tipo.status).toBe(409)
      expect(detalhesDe(tipo)[0]?.path).toBe('tipoPecaId')
    })

    it('escopo grande demais dá 409 em localId', async () => {
      // 2005 baldes: 5 condições x 401 locais, numa só entrada pelo motor
      const pai = await criarLocal(app, { nome: 'Galpão' })
      await prisma().local.createMany({
        data: Array.from({ length: 401 }, (_, i) => ({
          nome: `Caixa ${i}`,
          nomeChave: `caixa ${i}`,
          paiId: pai.id,
          tipo: 'CAIXA' as const,
        })),
      })
      const caixas = await prisma().local.findMany({
        where: { paiId: pai.id },
        select: { id: true },
      })
      const condicoes = ['NOVA', 'SEMINOVA', 'USADA', 'DESGASTADA', 'INSERVIVEL'] as const
      const lote = await prisma().loteEntrada.create({
        data: {
          tipo: 'LEGADO',
          data: new Date('2026-01-10T00:00:00.000Z'),
          criadoPorId: c.usuarioId,
          itens: {
            create: caixas.flatMap((cx, i) =>
              condicoes.map((condicao, j) => ({
                ordem: i * 5 + j,
                varianteId: c.faixaVerde,
                condicao,
                localId: cx.id,
                qtd: 1,
              })),
            ),
          },
        },
        include: { itens: true },
      })
      await app.get(AlmoxarifadoService).movimentar(
        {
          tipo: 'ENTRADA_LEGADO',
          itens: lote.itens.map((it) => ({
            loteItemId: it.id,
            varianteId: it.varianteId,
            rastreioEsperado: 'QUANTIDADE',
            condicao: it.condicao,
            localId: it.localId,
            qtd: 1,
            custoUnit: null,
            adquiridaEm: '2026-01-10',
            codigos: null,
            corrigeBaixaId: null,
          })),
        },
        { usuarioId: c.usuarioId },
      )
      const res = await rotas.abrir(admin, { localId: pai.id, tipoPecaId: null })
      expect(res.status).toBe(409)
      expect(detalhesDe(res)[0]).toMatchObject({ path: 'localId' })
      expect(detalhesDe(res)[0]?.message).toContain('divida a contagem por local')
      expect(await prisma().contagem.count()).toBe(0)
    }, 120_000)
  })

  describe('leitura de unidades', () => {
    it('ler duas vezes é idempotente; ler em outro local troca o local contado', async () => {
      const contagem = await abrirContagem(rotas, almoxarife, { localId: c.sala, cega: false })
      const codigo = await codigoDe(app, c.becaB)
      const primeira = await rotas.ler(almoxarife, contagem.id, c.araraB, [codigo])
      expect(primeira.status).toBe(200)
      expect((primeira.body as ResultadoLeituras).lidas).toEqual([
        { codigo, unidadeId: c.becaB, situacao: 'OK' },
      ])
      await rotas.ler(almoxarife, contagem.id, c.araraB, [codigo])
      let itens = await itensDe(rotas, almoxarife, contagem.id)
      expect(itens.filter((i) => i.unidade?.id === c.becaB)).toHaveLength(1)

      const outro = await rotas.ler(almoxarife, contagem.id, c.araraA, [codigo])
      expect((outro.body as ResultadoLeituras).lidas[0]?.situacao).toBe('LOCAL')
      itens = await itensDe(rotas, almoxarife, contagem.id)
      const item = itens.find((i) => i.unidade?.id === c.becaB)
      expect(item?.localContado?.id).toBe(c.araraA)
      expect(item?.local?.id).toBe(c.araraB)
    })

    it('peça fora do retrato lida vira item encontrado, com o local e o número do sistema', async () => {
      const contagem = await abrirContagem(rotas, admin, { localId: c.araraA, cega: false })
      const codigo = await codigoDe(app, c.becaB)
      const res = await rotas.ler(admin, contagem.id, c.araraA, [codigo])
      expect(res.status).toBe(200)
      const itens = await itensDe(rotas, admin, contagem.id)
      // F3-INVENTARIO-02: onde o sistema tinha a peça e números coerentes (1, 1, 0)
      expect(itens.find((i) => i.unidade?.id === c.becaB)).toMatchObject({
        origem: 'ENCONTRADO',
        local: { id: c.araraB },
        localContado: { id: c.araraA },
        qtdSistema: 1,
        qtdContada: 1,
        divergencia: 0,
        situacao: 'LOCAL',
      })

      // F3-INVENTARIO-01: o progresso separa o esperado do encontrado
      const detalhe = (await rotas.buscar(admin, contagem.id)).body as Contagem
      expect(detalhe.progresso).toMatchObject({
        unidadesLidas: 1,
        unidadesEsperadasLidas: 0,
        unidadesEncontradas: 1,
        baldesEncontrados: 0,
        encontrados: 1,
      })

      // no relatório: "Local no sistema" preenchido e 1;1;0
      await rotas.encerrar(admin, contagem.id, true)
      const csv = await request(app.getHttpServer())
        .get(`/api/estoque/contagens/${contagem.id}/relatorio.csv`)
        .set('Authorization', admin)
      const linha = csv.text.split('\r\n').find((l) => l.includes(codigo))
      expect(linha).toContain('Sala do acervo > Arara B;Sala do acervo > Arara A;1;1;0;')

      // aprovada: a transferência acontece e o item continua dizendo de onde a peça saiu
      expect((await rotas.aprovar(admin, contagem.id)).status).toBe(200)
      const unidade = await prisma().unidade.findUniqueOrThrow({ where: { id: c.becaB } })
      expect(unidade.localId).toBe(c.araraA)
      const aprovados = await itensDe(rotas, admin, contagem.id)
      expect(aprovados.find((i) => i.unidade?.id === c.becaB)).toMatchObject({
        local: { id: c.araraB },
        qtdSistema: 1,
        qtdContada: 1,
        divergencia: 0,
        situacao: 'LOCAL',
      })
    })

    it('na cega aberta a unidade encontrada sai sem o local do sistema', async () => {
      const contagem = await abrirContagem(rotas, admin, { localId: c.araraA })
      await rotas.ler(admin, contagem.id, c.araraA, [await codigoDe(app, c.becaB)])
      const item = (await itensDe(rotas, admin, contagem.id)).find((i) => i.unidade?.id === c.becaB)
      expect(item).not.toHaveProperty('local')
      expect(item).not.toHaveProperty('qtdSistema')
    })

    it('casos 8, 9 e 10: baixada 409, código inexistente 400, outro tipo 409; nada é gravado', async () => {
      const [baixada] = c.becasA
      if (baixada === undefined) throw new Error('cenário')
      await mover(app, c.usuarioId, {
        tipo: 'BAIXA',
        unidades: [baixada],
        saldos: [],
        motivoBaixa: 'DESGASTE',
        motivo: 'Rasgada',
        fotoIds: [],
      })
      const contagem = await abrirContagem(rotas, admin, { tipoPecaId: c.tipoBeca })
      const becaB = await codigoDe(app, c.becaB)

      const caso8 = await rotas.ler(admin, contagem.id, c.araraA, [
        becaB,
        await codigoDe(app, baixada),
      ])
      expect(caso8.status).toBe(409)
      expect(detalhesDe(caso8).map((d) => d.path)).toEqual(['codigos.1'])
      expect(detalhesDe(caso8)[0]?.message).toContain('Peça baixada')

      const caso10 = await rotas.ler(admin, contagem.id, c.araraA, [await codigoDe(app, c.capeloA)])
      expect(caso10.status).toBe(409)
      expect(detalhesDe(caso10)[0]?.path).toBe('codigos.0')
      expect(detalhesDe(caso10)[0]?.message).toContain('Fora do escopo desta contagem: Capelo')

      const caso9 = await rotas.ler(admin, contagem.id, c.araraA, [becaB, 'ZZ-9999'])
      expect(caso9.status).toBe(400)
      expect(detalhesDe(caso9)[0]?.path).toBe('codigos.1')

      const lidas = await prisma().contagemItem.count({
        where: { contagemId: contagem.id, qtdContada: { not: null } },
      })
      expect(lidas).toBe(0)
    })

    it('desfazer leitura: esperada volta a não lida, encontrada some; não lida dá 400', async () => {
      const contagem = await abrirContagem(rotas, admin, { localId: c.araraA, cega: false })
      const [beca] = c.becasA
      if (beca === undefined) throw new Error('cenário')
      await rotas.ler(admin, contagem.id, c.araraA, [
        await codigoDe(app, beca),
        await codigoDe(app, c.becaB),
      ])
      const res = await rotas.removerLeituras(admin, contagem.id, [beca, c.becaB])
      expect(res.status).toBe(200)
      expect((res.body as Contagem).progresso).toMatchObject({ unidadesLidas: 0, encontrados: 0 })
      const naoLida = await rotas.removerLeituras(admin, contagem.id, [beca])
      expect(naoLida.status).toBe(400)
      expect(detalhesDe(naoLida)[0]?.path).toBe('unidadeIds.0')
    })
  })

  describe('contagem por quantidade', () => {
    it('grava em valor absoluto; regravar substitui; balde novo entra como encontrado', async () => {
      const contagem = await abrirContagem(rotas, admin, { localId: c.sala, cega: false })
      const contar = (qtdContada: number) =>
        rotas.contar(admin, contagem.id, [
          { varianteId: c.faixaAzul, condicao: 'NOVA', localId: c.araraA, qtdContada },
        ])
      expect((await contar(7)).status).toBe(200)
      expect((await contar(9)).status).toBe(200)
      const novo = await rotas.contar(admin, contagem.id, [
        { varianteId: c.faixaVerde, condicao: 'USADA', localId: c.araraB, qtdContada: 3 },
      ])
      expect(novo.status).toBe(200)
      const itens = await itensDe(rotas, admin, contagem.id, { rastreio: 'QUANTIDADE' })
      const linhas = itens
        .map((i) => [i.variante.cor, i.condicao, i.origem, i.qtdSistema, i.qtdContada])
        .sort(
          (a, b) =>
            String(a[0]).localeCompare(String(b[0])) || String(a[1]).localeCompare(String(b[1])),
        )
      expect(linhas).toEqual([
        ['Azul', 'NOVA', 'ESPERADO', 10, 9],
        ['Azul', 'USADA', 'ESPERADO', 5, null],
        ['Verde', 'USADA', 'ENCONTRADO', 0, 3],
      ])
    })

    it('variante por unidade 400, de outro tipo 409, local fora do escopo 409', async () => {
      const contagem = await abrirContagem(rotas, admin, {
        localId: c.araraA,
        tipoPecaId: c.tipoFaixa,
      })
      const res = await rotas.contar(admin, contagem.id, [
        { varianteId: c.becaM, condicao: 'NOVA', localId: c.araraA, qtdContada: 1 },
      ])
      expect(res.status).toBe(400)
      expect(detalhesDe(res)[0]?.path).toBe('itens.0.varianteId')
      const fora = await rotas.contar(admin, contagem.id, [
        { varianteId: c.faixaAzul, condicao: 'NOVA', localId: c.araraB, qtdContada: 1 },
      ])
      expect(fora.status).toBe(409)
      expect(detalhesDe(fora)[0]?.path).toBe('itens.0.localId')
    })
  })

  describe('encerrar, reabrir e cancelar', () => {
    it('balde sem contagem impede o encerramento; com o aceite vira zero; reabrir desfaz', async () => {
      const contagem = await abrirContagem(rotas, admin, { localId: c.sala, cega: false })
      await rotas.contar(admin, contagem.id, [
        { varianteId: c.faixaAzul, condicao: 'NOVA', localId: c.araraA, qtdContada: 10 },
      ])
      const sem = await rotas.encerrar(admin, contagem.id)
      expect(sem.status).toBe(409)
      expect(detalhesDe(sem).map((d) => d.path)).toEqual(['naoContadosComoZero'])
      expect(detalhesDe(sem)[0]?.message).toContain('Faltam 1 balde')

      const com = await rotas.encerrar(admin, contagem.id, true)
      expect(com.status).toBe(200)
      expect((com.body as Contagem).status).toBe('EM_REVISAO')
      const zerados = await prisma().contagemItem.count({
        where: { contagemId: contagem.id, zeradoNoEncerramento: true, qtdContada: 0 },
      })
      expect(zerados).toBe(6) // 5 unidades não lidas e o balde de Arara B
      // o zero do encerramento não foi contado por ninguém (F3-EXPORTAR-03)
      const itensApi = (await rotas.itens(admin, contagem.id)).body as Paginado<ItemContagem>
      const naoContados = itensApi.data.filter((i) => i.qtdContada === 0)
      expect(naoContados).toHaveLength(6)
      for (const item of naoContados) {
        expect(item.contadoPor).toBeNull()
        expect(item.contadoEm).toBeNull()
      }
      expect(itensApi.data.find((i) => i.qtdContada === 10)?.contadoPor).not.toBeNull()

      const reaberta = await rotas.reabrir(admin, contagem.id)
      expect(reaberta.status).toBe(200)
      expect((reaberta.body as Contagem).status).toBe('ABERTA')
      const itens = await prisma().contagemItem.findMany({ where: { contagemId: contagem.id } })
      expect(itens.filter((i) => i.qtdContada === null)).toHaveLength(6)
      expect(itens.filter((i) => i.qtdContada === 10)).toHaveLength(1)
      expect((await rotas.encerrar(admin, contagem.id)).status).toBe(409)
    })

    it('cancelar não gera movimento; ações fora do estado dão 409 em status', async () => {
      const contagem = await abrirContagem(rotas, almoxarife, { localId: c.araraA })
      const movimentos = await prisma().movimento.count()
      expect((await rotas.reabrir(almoxarife, contagem.id)).status).toBe(409)
      const semMotivo = await rotas.cancelar(almoxarife, contagem.id, ' ')
      expect(semMotivo.status).toBe(400)
      const cancelada = await rotas.cancelar(almoxarife, contagem.id)
      expect(cancelada.status).toBe(200)
      expect(cancelada.body).toMatchObject({
        status: 'CANCELADA',
        motivoCancelamento: 'Aberta por engano',
      })
      expect(await prisma().movimento.count()).toBe(movimentos)

      const codigo = await codigoDe(app, c.becaB)
      const depois = [
        await rotas.ler(almoxarife, contagem.id, c.araraA, [codigo]),
        await rotas.encerrar(almoxarife, contagem.id, true),
        await rotas.reabrir(almoxarife, contagem.id),
        await rotas.cancelar(almoxarife, contagem.id),
      ]
      for (const res of depois) {
        expect(res.status).toBe(409)
        expect(detalhesDe(res)[0]?.path).toBe('status')
      }
      expect(detalhesDe(depois[0] ?? { body: {} })[0]?.message).toBe(
        `A contagem ${contagem.numero} está cancelada: não pode mais mudar.`,
      )
    })

    it('em revisão não aceita leitura: "reabra para contar de novo"', async () => {
      const contagem = await abrirContagem(rotas, admin, {
        localId: c.araraA,
        tipoPecaId: c.tipoBeca,
      })
      await rotas.encerrar(admin, contagem.id)
      const res = await rotas.ler(admin, contagem.id, c.araraA, [await codigoDe(app, c.becaB)])
      expect(res.status).toBe(409)
      expect(detalhesDe(res)[0]?.message).toBe(
        `A contagem ${contagem.numero} está em revisão: reabra para contar de novo.`,
      )
    })
  })

  describe('contagem aberta e não cega (7b)', () => {
    it('item não contado fica sem situação e fora do resumo; mexido depois da marca é ALTERADO', async () => {
      const contagem = await abrirContagem(rotas, admin, { localId: c.sala, cega: false })
      const [lida] = c.becasA
      if (lida === undefined) throw new Error('cenário')
      await rotas.ler(admin, contagem.id, c.araraA, [await codigoDe(app, lida)])
      await rotas.contar(admin, contagem.id, [
        { varianteId: c.faixaAzul, condicao: 'NOVA', localId: c.araraA, qtdContada: 10 },
      ])

      const resumoZerado = { OK: 0, FALTA: 0, SOBRA: 0, LOCAL: 0, PENDENCIA: 0, ALTERADO: 0 }
      const detalhe = (await rotas.buscar(admin, contagem.id)).body as Contagem
      // só a beca lida e o balde contado têm situação: os 4 não lidos e o balde da Arara B não
      expect(detalhe.resumo).toEqual({ ...resumoZerado, OK: 2 })
      const itens = await itensDe(rotas, admin, contagem.id)
      const semSituacao = itens.filter((i) => !('situacao' in i))
      expect(semSituacao).toHaveLength(5)
      for (const item of semSituacao) {
        expect(item.qtdContada).toBeNull()
        expect(item).not.toHaveProperty('divergencia')
        expect(item).not.toHaveProperty('texto')
      }
      expect(await itensDe(rotas, admin, contagem.id, { situacao: 'PENDENCIA' })).toHaveLength(0)

      // a beca da Arara B (não lida) sai depois da abertura: o retrato dela já não vale
      await mover(app, c.usuarioId, {
        tipo: 'SAIDA',
        unidades: [c.becaB],
        saldos: [],
        parametros: { destino: 'EM_USO' },
        motivo: null,
        fotoIds: [],
      })
      const depois = (await rotas.buscar(admin, contagem.id)).body as Contagem
      expect(depois.resumo).toEqual({ ...resumoZerado, OK: 2, ALTERADO: 1 })
      const alterados = await itensDe(rotas, admin, contagem.id, { situacao: 'ALTERADO' })
      expect(alterados.map((i) => i.unidade?.id)).toEqual([c.becaB])
      expect(alterados[0]?.texto).toBe('Mudou durante a contagem: recontar')
    })
  })

  describe('contagem cega (D-092)', () => {
    it('aberta e cega esconde os números do sistema para ADMIN e ALMOXARIFE', async () => {
      const contagem = await abrirContagem(rotas, almoxarife, { localId: c.sala })
      const [lida] = c.becasA
      if (lida === undefined) throw new Error('cenário')
      const leitura = await rotas.ler(almoxarife, contagem.id, c.araraA, [
        await codigoDe(app, lida),
      ])
      expect((leitura.body as ResultadoLeituras).lidas).toEqual([
        { codigo: await codigoDe(app, lida), unidadeId: lida },
      ])

      for (const sessao of [admin, almoxarife]) {
        const detalhe = (await rotas.buscar(sessao, contagem.id)).body as Contagem
        expect(detalhe.resumo).toBeUndefined()
        expect(detalhe.progresso).toEqual({ unidadesLidas: 1, baldesContados: 0 })

        const itens = await itensDe(rotas, sessao, contagem.id)
        // só a unidade lida e os dois baldes; sem qtdSistema e sem situação
        expect(itens).toHaveLength(3)
        expect(itens.filter((i) => i.unidade !== null).map((i) => i.unidade?.id)).toEqual([lida])
        for (const item of itens) {
          expect(item).not.toHaveProperty('qtdSistema')
          expect(item).not.toHaveProperty('situacao')
          expect(item).not.toHaveProperty('divergencia')
        }
        const filtro = await rotas.itens(sessao, contagem.id, { situacao: 'FALTA' })
        expect(filtro.status).toBe(400)
        expect(detalhesDe(filtro)[0]?.path).toBe('situacao')

        const lista = (await rotas.listar(sessao)).body as Paginado<ContagemResumo>
        expect(lista.data[0]).not.toHaveProperty('progresso')
        expect(lista.data[0]).not.toHaveProperty('divergencias')
      }

      await rotas.encerrar(almoxarife, contagem.id, true)
      const revisao = (await rotas.buscar(admin, contagem.id)).body as Contagem
      expect(revisao.progresso).toMatchObject({ unidadesEsperadas: 5, baldesEsperados: 2 })
      expect(revisao.resumo).toEqual({
        OK: 1,
        FALTA: 6,
        SOBRA: 0,
        LOCAL: 0,
        PENDENCIA: 0,
        ALTERADO: 0,
      })
      const itens = await itensDe(rotas, admin, contagem.id, { situacao: 'FALTA' })
      expect(itens).toHaveLength(6)
      expect(itens[0]).toHaveProperty('qtdSistema')
      const lista = (await rotas.listar(admin)).body as Paginado<ContagemResumo>
      expect(lista.data[0]).toHaveProperty('progresso')
    })
  })

  describe('contagem cega: retrato das unidades (F3-REV-04)', () => {
    it('aberta e cega omite origem e local das unidades, inclusive no filtro por local', async () => {
      const contagem = await abrirContagem(rotas, almoxarife, { localId: c.sala })
      const [lida] = c.becasA
      if (lida === undefined) throw new Error('cenário')
      // uma esperada no lugar certo e a beca da Arara B lida na Arara A
      await rotas.ler(almoxarife, contagem.id, c.araraA, [
        await codigoDe(app, lida),
        await codigoDe(app, c.becaB),
      ])

      const itens = await itensDe(rotas, almoxarife, contagem.id)
      const unidades = itens.filter((i) => i.unidade !== null)
      expect(unidades).toHaveLength(2)
      for (const item of unidades) {
        expect(item).not.toHaveProperty('origem')
        expect(item).not.toHaveProperty('local')
        expect(item.localContado?.id).toBe(c.araraA)
      }
      // o balde mantém o local: é parte da chave do que se conta
      const baldes = itens.filter((i) => i.unidade === null)
      expect(baldes.map((b) => b.local?.id).sort()).toEqual([c.araraA, c.araraB].sort())
      expect(baldes.every((b) => b.origem === 'ESPERADO')).toBe(true)

      // filtrar pela Arara B não revela que a beca lida na A estava na B no sistema
      const naB = await itensDe(rotas, almoxarife, contagem.id, { localId: c.araraB })
      expect(naB.filter((i) => i.unidade !== null)).toHaveLength(0)
      const naA = await itensDe(rotas, almoxarife, contagem.id, { localId: c.araraA })
      expect(naA.filter((i) => i.unidade !== null)).toHaveLength(2)

      const detalhe = (await rotas.buscar(almoxarife, contagem.id)).body as Contagem
      expect(detalhe.progresso).not.toHaveProperty('encontrados')
      expect(detalhe.progresso).not.toHaveProperty('unidadesEsperadasLidas')
      expect(detalhe.progresso).not.toHaveProperty('unidadesEncontradas')

      // encerrada, tudo volta: origem, local do retrato e o filtro pelo local do sistema
      await rotas.encerrar(almoxarife, contagem.id, true)
      const revisao = await itensDe(rotas, admin, contagem.id, { localId: c.araraB })
      const becaB = revisao.find((i) => i.unidade?.id === c.becaB)
      expect(becaB).toMatchObject({ origem: 'ESPERADO', local: { id: c.araraB } })
    })

    it('aberta e não cega mostra origem e local das unidades', async () => {
      const contagem = await abrirContagem(rotas, almoxarife, { localId: c.sala, cega: false })
      await rotas.ler(almoxarife, contagem.id, c.araraA, [await codigoDe(app, c.becaB)])
      const item = (await itensDe(rotas, almoxarife, contagem.id)).find(
        (i) => i.unidade?.id === c.becaB,
      )
      expect(item).toMatchObject({ origem: 'ESPERADO', local: { id: c.araraB } })
    })
  })

  it('ATENDENTE recebe 403 antes da validação', async () => {
    const atendente = await sessaoDe(app, 'ATENDENTE')
    expect((await rotas.abrir(atendente, {})).status).toBe(403)
    expect((await rotas.listar(atendente)).status).toBe(403)
  })
})
