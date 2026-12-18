import type { NestExpressApplication } from '@nestjs/platform-express'
import {
  SCHEMA_DO_BLOCO,
  hojeNoFuso,
  resumoEstoqueSchema,
  type BlocoAcuracidade,
  type BlocoCondicao,
  type BlocoEnvelhecimento,
  type BlocoFila,
  type BlocoPainel,
  type BlocoParadas,
  type BlocoPerdas,
  type BlocoTamanhos,
  type BlocoValor,
  type ResumoEstoque,
} from '@becas/shared'
import request from 'supertest'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { corteDeMeses, mesesEntre } from '../src/insights/painel.service'
import { PrismaService } from '../src/prisma/prisma.service'
import { conferirConsistencia, criarLocal, darEntrada, mover } from './almoxarifado-util'
import { criarGrade, criarModelo, criarTipo, criarVariante, sessaoDe } from './catalogo-util'
import { criarApp, criarUsuario } from './helpers'
import { abrirContagem, rotasDeContagem } from './estoque-util'

const ANTIGA = new Date('2025-06-01T12:00:00.000Z')
const DIA_MS = 86_400_000

/**
 * Dataset do painel, conferido à mão (todas as peças em Sala > Arara A, o capelo no Depósito):
 *
 * Beca tradicional (UNITARIO, grade P e M, mínima USADA):
 * - P1 e P2: NOVA, custo 100,00, entrada agora. P1 sai (EM_USO) e é extraviada; P2 vai à
 *   higienização (fica NOVA: só o retorno de uso conta uso).
 * - P3: NOVA, custo 100,00, entrada em 01/06/2025, disponível desde então (parada).
 * - M1 e M2: USADA, sem custo, entrada em 01/06/2025. M1 vai à manutenção há 10 dias; M2 parada.
 * Capelo clássico (UNITARIO, grade de um tamanho): 1 NOVA, custo 20,00, no Depósito.
 * Faixa de cetim (QUANTIDADE, grade P e M, todas no P):
 * - Azul: 10 NOVA a 5,00 (2 saem para EM_USO) e 5 USADA de legado sem custo (1 baixada por
 *   desgaste). Custo médio da variante: 5,00.
 * - Verde: 6 NOVA a 3,00, entrada em 01/06/2025, sem saída (parada).
 */
describe('estoque: painel', () => {
  let app: NestExpressApplication
  let admin: string
  let almoxarife: string
  let atendente: string
  let ids: {
    usuario: string
    sala: string
    araraA: string
    tipoBeca: string
    tipoCapelo: string
    tipoFaixa: string
    p1: string
    p2: string
    p3: string
    m1: string
    m2: string
    faixaAzul: string
    faixaVerde: string
    becaM: string
    tamP: string
    tamM: string
    lotes: string[]
  }
  const prisma = () => app.get(PrismaService)
  const bloco = (
    sessao: string,
    nome: BlocoPainel | 'resumo',
    query: Record<string, string> = {},
  ) =>
    request(app.getHttpServer())
      .get(`/api/estoque/painel/${nome}`)
      .query(query)
      .set('Authorization', sessao)
  async function ler<T>(nome: BlocoPainel, sessao = admin, query: Record<string, string> = {}) {
    const res = await bloco(sessao, nome, query)
    expect(res.status, JSON.stringify(res.body)).toBe(200)
    const validado = SCHEMA_DO_BLOCO[nome].safeParse(res.body)
    expect(validado.success, JSON.stringify(validado.error?.issues)).toBe(true)
    return res.body as T
  }

  beforeAll(async () => {
    app = await criarApp()
  })
  afterAll(async () => {
    await app.close()
  })
  afterEach(async () => {
    await conferirConsistencia(app)
  })

  beforeEach(async () => {
    admin = await sessaoDe(app, 'ADMIN')
    almoxarife = await sessaoDe(app, 'ALMOXARIFE')
    atendente = await sessaoDe(app, 'ATENDENTE')
    const { usuario } = await criarUsuario(app, { email: 'painel@exemplo.local', nome: 'Painel' })
    const u = { usuarioId: usuario.id }
    const sala = (await criarLocal(app, { nome: 'Sala do acervo' })).id
    const araraA = (await criarLocal(app, { nome: 'Arara A', paiId: sala, tipo: 'ARARA' })).id
    const deposito = (await criarLocal(app, { nome: 'Depósito' })).id

    const grade = await criarGrade(app, { tamanhos: ['P', 'M'] })
    const [tamP, tamM] = grade.tamanhos
    const unico = await criarGrade(app, { nome: 'Único', tamanhos: ['Único'] })
    const tamUnico = unico.tamanhos[0]
    if (tamP === undefined || tamM === undefined || tamUnico === undefined) throw new Error('grade')
    const tipoBeca = (await criarTipo(app, { gradeId: grade.id, nome: 'Beca' })).id
    const tipoCapelo = (await criarTipo(app, { gradeId: unico.id, nome: 'Capelo' })).id
    const tipoFaixa = (
      await criarTipo(app, { gradeId: grade.id, nome: 'Faixa', rastreio: 'QUANTIDADE' })
    ).id
    const mBeca = await criarModelo(app, { tipoPecaId: tipoBeca, nome: 'Beca tradicional' })
    const mCapelo = await criarModelo(app, { tipoPecaId: tipoCapelo, nome: 'Capelo clássico' })
    const mFaixa = await criarModelo(app, { tipoPecaId: tipoFaixa, nome: 'Faixa de cetim' })
    const v = async (modeloId: string, tamanhoId: string, cor: string) =>
      (await criarVariante(app, { modeloId, tamanhoId, cor })).id
    const becaP = await v(mBeca.id, tamP.id, 'Preto')
    const becaM = await v(mBeca.id, tamM.id, 'Preto')
    const capelo = await v(mCapelo.id, tamUnico.id, 'Preto')
    const faixaAzul = await v(mFaixa.id, tamP.id, 'Azul')
    const faixaVerde = await v(mFaixa.id, tamP.id, 'Verde')

    const criadas = (r: { unidadesCriadas: { id: string }[] }) => r.unidadesCriadas.map((x) => x.id)
    const [p1, p2] = criadas(
      await darEntrada(app, u, { varianteId: becaP, localId: araraA, qtd: 2, custoUnit: 10000 }),
    )
    const [p3] = criadas(
      await darEntrada(app, u, {
        varianteId: becaP,
        localId: araraA,
        qtd: 1,
        custoUnit: 10000,
        em: ANTIGA,
      }),
    )
    const [m1, m2] = criadas(
      await darEntrada(app, u, {
        varianteId: becaM,
        localId: araraA,
        qtd: 2,
        condicao: 'USADA',
        tipo: 'ENTRADA_LEGADO',
        em: ANTIGA,
      }),
    )
    await darEntrada(app, u, { varianteId: capelo, localId: deposito, qtd: 1, custoUnit: 2000 })
    await darEntrada(app, u, { varianteId: faixaAzul, localId: araraA, qtd: 10, custoUnit: 500 })
    await darEntrada(app, u, {
      varianteId: faixaAzul,
      localId: araraA,
      qtd: 5,
      condicao: 'USADA',
      tipo: 'ENTRADA_LEGADO',
    })
    await darEntrada(app, u, {
      varianteId: faixaVerde,
      localId: araraA,
      qtd: 6,
      custoUnit: 300,
      em: ANTIGA,
    })
    const exigir = (id: string | undefined): string => {
      if (id === undefined) throw new Error('cenário')
      return id
    }
    const [up1, up2, up3, um1, um2] = [p1, p2, p3, m1, m2].map(exigir) as [
      string,
      string,
      string,
      string,
      string,
    ]

    const base = { motivo: null, fotoIds: [] }
    await mover(app, usuario.id, {
      tipo: 'SAIDA',
      unidades: [up1],
      saldos: [],
      parametros: { destino: 'EM_USO' },
      ...base,
    })
    await mover(app, usuario.id, {
      tipo: 'EXTRAVIO',
      unidades: [up1],
      saldos: [],
      parametros: {},
      motivo: 'Não voltou do evento',
      fotoIds: [],
    })
    await mover(app, usuario.id, {
      tipo: 'ENVIO_HIGIENIZACAO',
      unidades: [up2],
      saldos: [],
      parametros: {},
      ...base,
    })
    await mover(
      app,
      usuario.id,
      {
        tipo: 'ENVIO_MANUTENCAO',
        unidades: [um1],
        saldos: [],
        parametros: {},
        motivo: 'Costura aberta',
        fotoIds: [],
      },
      { em: new Date(Date.now() - 10 * DIA_MS) },
    )
    await mover(app, usuario.id, {
      tipo: 'SAIDA',
      unidades: [],
      saldos: [
        {
          varianteId: faixaAzul,
          condicao: 'NOVA',
          statusDe: 'DISPONIVEL',
          localDeId: araraA,
          qtd: 2,
        },
      ],
      parametros: { destino: 'EM_USO' },
      ...base,
    })
    await mover(app, usuario.id, {
      tipo: 'BAIXA',
      unidades: [],
      saldos: [
        {
          varianteId: faixaAzul,
          condicao: 'USADA',
          statusDe: 'DISPONIVEL',
          localDeId: araraA,
          qtd: 1,
        },
      ],
      motivoBaixa: 'DESGASTE',
      motivo: 'Desfiada',
      fotoIds: [],
    })
    await prisma().variante.update({ where: { id: becaM }, data: { estoqueMinimo: 5 } })
    const lotes = (
      await prisma().loteEntrada.findMany({ orderBy: { numero: 'asc' }, select: { id: true } })
    ).map((l) => l.id)
    ids = {
      usuario: usuario.id,
      sala,
      araraA,
      tipoBeca,
      tipoCapelo,
      tipoFaixa,
      p1: up1,
      p2: up2,
      p3: up3,
      m1: um1,
      m2: um2,
      faixaAzul,
      faixaVerde,
      becaM,
      tamP: tamP.id,
      tamM: tamM.id,
      lotes,
    }
  })

  it('resumo: números dos cartões; o atendente não recebe o valor do acervo', async () => {
    const res = await bloco(almoxarife, 'resumo')
    expect(res.status).toBe(200)
    expect(resumoEstoqueSchema.safeParse(res.body).success).toBe(true)
    expect(res.body as ResumoEstoque).toEqual({
      abaixoDoMinimo: 1,
      reavaliacoesPendentes: 0,
      presos: { higienizacao: 1, manutencao: 1 },
      contagensAbertas: 0,
      pecas: 25,
      valorAcervo: 30800,
      pecasSemCusto: 2,
    })
    const doAtendente = await bloco(atendente, 'resumo')
    expect(doAtendente.status).toBe(200)
    expect(doAtendente.body).not.toHaveProperty('valorAcervo')
    expect(doAtendente.body).not.toHaveProperty('pecasSemCusto')
    expect((doAtendente.body as ResumoEstoque).pecas).toBe(25)
  })

  it('condição: tipo x condição das peças físicas', async () => {
    const b = await ler<BlocoCondicao>('condicao', atendente)
    const zero = { NOVA: 0, SEMINOVA: 0, USADA: 0, DESGASTADA: 0, INSERVIVEL: 0 }
    expect(b.periodo).toBeNull()
    expect(b.amostra).toEqual({ pecas: 25, descricao: '25 peças no acervo' })
    expect(b.linhas).toEqual([
      {
        tipoPeca: { id: ids.tipoBeca, nome: 'Beca' },
        porCondicao: { ...zero, NOVA: 2, USADA: 2 },
        total: 4,
      },
      {
        tipoPeca: { id: ids.tipoCapelo, nome: 'Capelo' },
        porCondicao: { ...zero, NOVA: 1 },
        total: 1,
      },
      {
        tipoPeca: { id: ids.tipoFaixa, nome: 'Faixa' },
        porCondicao: { ...zero, NOVA: 16, USADA: 4 },
        total: 20,
      },
    ])
    expect(b.totais).toEqual({ ...zero, NOVA: 19, USADA: 6 })
  })

  it('envelhecimento: unidades vivas por lote e modelo, idade desde o lote', async () => {
    const b = await ler<BlocoEnvelhecimento>('envelhecimento')
    const idade = mesesEntre('2026-01-10', hojeNoFuso())
    expect(b.periodo).toEqual({ de: '2026-01-10', ate: hojeNoFuso() })
    expect(b.amostra.pecas).toBe(5)
    expect(
      b.linhas.map((l) => ({
        lote: l.lote.id,
        modelo: l.modelo.nome,
        unidades: l.unidades,
        nova: l.porCondicao.NOVA,
        usada: l.porCondicao.USADA,
        idade: l.idadeMeses,
        usos: l.usosMedios,
      })),
    ).toEqual([
      // o lote de P1 e P2 mostra só P2 (P1 foi extraviada)
      {
        lote: ids.lotes[0],
        modelo: 'Beca tradicional',
        unidades: 1,
        nova: 1,
        usada: 0,
        idade,
        usos: 0,
      },
      {
        lote: ids.lotes[1],
        modelo: 'Beca tradicional',
        unidades: 1,
        nova: 1,
        usada: 0,
        idade,
        usos: 0,
      },
      {
        lote: ids.lotes[2],
        modelo: 'Beca tradicional',
        unidades: 2,
        nova: 0,
        usada: 2,
        idade,
        usos: 0,
      },
      {
        lote: ids.lotes[3],
        modelo: 'Capelo clássico',
        unidades: 1,
        nova: 1,
        usada: 0,
        idade,
        usos: 0,
      },
    ])
  })

  it('tamanhos: aptas no acervo por tamanho, só tipos com mais de um tamanho', async () => {
    const b = await ler<BlocoTamanhos>('tamanhos')
    expect(b.periodo).toBeNull()
    expect(b.amostra.pecas).toBe(23)
    expect(b.tipos).toEqual([
      {
        tipoPeca: { id: ids.tipoBeca, nome: 'Beca' },
        total: 3,
        tamanhos: [
          // P2 em higienização conta no acervo; M1 em manutenção não
          { tamanho: { id: ids.tamP, rotulo: 'P' }, aptas: 2, parcela: 66.7 },
          { tamanho: { id: ids.tamM, rotulo: 'M' }, aptas: 1, parcela: 33.3 },
        ],
      },
      {
        tipoPeca: { id: ids.tipoFaixa, nome: 'Faixa' },
        total: 20,
        tamanhos: [
          { tamanho: { id: ids.tamP, rotulo: 'P' }, aptas: 20, parcela: 100 },
          { tamanho: { id: ids.tamM, rotulo: 'M' }, aptas: 0, parcela: 0 },
        ],
      },
    ])
  })

  it('valor: custo das unidades e custo médio das peças por quantidade; 403 para o atendente', async () => {
    const b = await ler<BlocoValor>('valor', almoxarife)
    expect(b.linhas.map((l) => [l.tipoPeca.nome, l.condicao, l.pecas, l.centavos])).toEqual([
      ['Beca', 'NOVA', 2, 20000],
      ['Beca', 'USADA', 2, 0],
      ['Capelo', 'NOVA', 1, 2000],
      // Azul 10 x 5,00 mais Verde 6 x 3,00
      ['Faixa', 'NOVA', 16, 6800],
      // a usada de legado não tem custo próprio: vale o custo médio da variante
      ['Faixa', 'USADA', 4, 2000],
    ])
    expect(b.totalCentavos).toBe(30800)
    expect(b.pecasSemCusto).toBe(2)
    // F3-PAINEL-02: a linha diz quantas ficaram sem custo (as duas becas usadas)
    expect(b.linhas.map((l) => l.pecasSemCusto)).toEqual([0, 2, 0, 0, 0])
    expect(b.amostra.pecas).toBe(25)
    expect((await bloco(atendente, 'valor')).status).toBe(403)
    expect((await bloco(atendente, 'valor', { meses: 'x' })).status).toBe(403)
  })

  it('paradas: unidades disponíveis sem movimento e variantes sem saída desde o corte', async () => {
    const b = await ler<BlocoParadas>('paradas', atendente)
    expect(b.meses).toBe(6)
    expect(b.periodo?.ate).toBe(hojeNoFuso())
    const esperadas = [ids.p3, ids.m2]
    const codigos = await prisma().unidade.findMany({
      where: { id: { in: esperadas } },
      orderBy: { codigo: 'asc' },
      select: { id: true },
    })
    expect(b.unidades.map((u) => u.id)).toEqual(codigos.map((c) => c.id))
    expect(b.unidades[0]?.local?.caminho).toBe('Sala do acervo > Arara A')
    expect(b.unidades[0]?.ultimoMovimentoEm).toBe(ANTIGA.toISOString())
    expect(b.saldos).toEqual([
      {
        variante: { id: ids.faixaVerde, rotulo: 'Faixa de cetim P Verde' },
        qtd: 6,
        ultimaSaidaEm: null,
      },
    ])
    expect(b.amostra.pecas).toBe(8)
    // com 24 meses, o corte fica antes de 01/06/2025: nada está parado
    const longo = await ler<BlocoParadas>('paradas', admin, { meses: '24' })
    expect(longo.unidades).toEqual([])
    expect(longo.saldos).toEqual([])
  })

  it('fila: dias desde a ida para higienização e manutenção, em faixas', async () => {
    const b = await ler<BlocoFila>('fila')
    expect(b.faixas).toEqual([
      { faixa: '0-2', higienizacao: 1, manutencao: 0 },
      { faixa: '3-7', higienizacao: 0, manutencao: 0 },
      { faixa: '8-30', higienizacao: 0, manutencao: 1 },
      { faixa: '31+', higienizacao: 0, manutencao: 0 },
    ])
    expect(b.unidades.map((u) => [u.id, u.status, u.dias])).toEqual([
      [ids.m1, 'MANUTENCAO', 10],
      [ids.p2, 'HIGIENIZACAO', 0],
    ])
    expect(b.pecasPorQuantidade).toEqual({ higienizacao: 0, manutencao: 0 })
    expect(b.amostra.pecas).toBe(2)
  })

  it('fila: mudar a condição dentro da manutenção não zera os dias (F3-REV-11)', async () => {
    await mover(app, ids.usuario, {
      tipo: 'MUDANCA_CONDICAO',
      unidades: [ids.m1],
      saldos: [],
      parametros: { condicaoPara: 'USADA' },
      motivo: 'Reavaliada na oficina',
      fotoIds: [],
    })
    const b = await ler<BlocoFila>('fila')
    expect(b.unidades.find((u) => u.id === ids.m1)?.dias).toBe(10)
  })

  it('perdas: a baixa de peça já extraviada não conta de novo (F3-REV-12)', async () => {
    await mover(app, ids.usuario, {
      tipo: 'BAIXA',
      unidades: [ids.p1],
      saldos: [],
      motivoBaixa: 'EXTRAVIO',
      motivo: 'Dada como perdida',
      fotoIds: [],
    })
    const b = await ler<BlocoPerdas>('perdas')
    expect(b.linhas.map((l) => [l.modelo.nome, l.origem, l.qtd])).toEqual([
      ['Beca tradicional', 'EXTRAVIO', 1],
      ['Faixa de cetim', 'BAIXA', 1],
    ])
  })

  it('corte de meses no fuso, sem estourar o fim do mês (F3-REV-18)', () => {
    // 31/03 às 09:00 em Fortaleza menos 1 mês: 28/02 às 09:00
    expect(corteDeMeses(1, new Date('2027-03-31T12:00:00.000Z')).toISOString()).toBe(
      '2027-02-28T12:00:00.000Z',
    )
    // 01/04 às 02:00 UTC ainda é 31/03 em Fortaleza: o corte é 28/02 às 23:00 de lá
    expect(corteDeMeses(1, new Date('2027-04-01T02:00:00.000Z')).toISOString()).toBe(
      '2027-03-01T02:00:00.000Z',
    )
    // ano bissexto e mais de 12 meses
    expect(corteDeMeses(1, new Date('2028-03-31T15:30:00.000Z')).toISOString()).toBe(
      '2028-02-29T15:30:00.000Z',
    )
    expect(corteDeMeses(14, new Date('2027-01-15T12:00:00.000Z')).toISOString()).toBe(
      '2025-11-15T12:00:00.000Z',
    )
  })

  it('perdas: baixa por motivo, extravio e falta de inventário; custo só para A e M', async () => {
    const b = await ler<BlocoPerdas>('perdas', almoxarife)
    expect(b.linhas.map((l) => [l.modelo.nome, l.origem, l.motivoBaixa, l.qtd, l.custo])).toEqual([
      ['Beca tradicional', 'EXTRAVIO', null, 1, 10000],
      ['Faixa de cetim', 'BAIXA', 'DESGASTE', 1, 500],
    ])
    expect(b.amostra.pecas).toBe(2)
    const doAtendente = await ler<BlocoPerdas>('perdas', atendente)
    expect(doAtendente.linhas).toHaveLength(2)
    for (const linha of doAtendente.linhas) expect(linha).not.toHaveProperty('custo')
  })

  it('acuracidade: contagem aprovada com uma falta; a falta entra nas perdas', async () => {
    const rotas = rotasDeContagem(app)
    const contagem = await abrirContagem(rotas, almoxarife, {
      localId: ids.araraA,
      tipoPecaId: ids.tipoFaixa,
    })
    const contar = await rotas.contar(almoxarife, contagem.id, [
      { varianteId: ids.faixaAzul, condicao: 'NOVA', localId: ids.araraA, qtdContada: 7 },
      { varianteId: ids.faixaAzul, condicao: 'USADA', localId: ids.araraA, qtdContada: 4 },
      { varianteId: ids.faixaVerde, condicao: 'NOVA', localId: ids.araraA, qtdContada: 6 },
    ])
    expect(contar.status).toBe(200)
    expect((await rotas.encerrar(almoxarife, contagem.id)).status).toBe(200)
    expect((await rotas.aprovar(admin, contagem.id)).status).toBe(200)

    const b = await ler<BlocoAcuracidade>('acuracidade', atendente)
    expect(b.amostra).toEqual({ pecas: 3, descricao: '1 contagem aprovada, 3 itens' })
    expect(b.contagens).toHaveLength(1)
    const [c] = b.contagens
    // 1 - |−1| / (8 + 4 + 6) = 94,4%
    expect(c).toMatchObject({ itens: 3, divergentes: 1, estaveis: 3, acuracidade: 94.4 })
    expect(c?.porLocal).toEqual([
      {
        local: { id: ids.sala, caminho: 'Sala do acervo' },
        itens: 3,
        divergentes: 1,
        acuracidade: 94.4,
      },
    ])
    expect(c?.porTipo).toEqual([
      {
        tipoPeca: { id: ids.tipoFaixa, nome: 'Faixa' },
        itens: 3,
        divergentes: 1,
        acuracidade: 94.4,
      },
    ])

    const perdas = await ler<BlocoPerdas>('perdas', admin)
    expect(perdas.linhas.find((l) => l.origem === 'FALTA_INVENTARIO')).toMatchObject({
      origem: 'FALTA_INVENTARIO',
      motivoBaixa: null,
      qtd: 1,
      custo: 500,
    })
    const resumo = (await bloco(admin, 'resumo')).body as ResumoEstoque
    expect(resumo.pecas).toBe(24)
  })

  it('meses fora da faixa é 400; T lê os blocos sem custo', async () => {
    for (const meses of ['0', '37', '1.5', 'x']) {
      const res = await bloco(admin, 'perdas', { meses })
      expect(res.status, meses).toBe(400)
    }
    for (const nome of [
      'condicao',
      'envelhecimento',
      'tamanhos',
      'paradas',
      'fila',
      'acuracidade',
    ] as const) {
      expect((await bloco(atendente, nome)).status, nome).toBe(200)
    }
  })
})
