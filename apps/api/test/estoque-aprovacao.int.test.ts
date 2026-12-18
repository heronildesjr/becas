import type { NestExpressApplication } from '@nestjs/platform-express'
import { resultadoAprovacaoSchema, type Contagem, type ResultadoAprovacao } from '@becas/shared'
import { Client } from 'pg'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { PrismaService } from '../src/prisma/prisma.service'
import { conferirConsistencia, mover } from './almoxarifado-util'
import { sessaoDe } from './catalogo-util'
import { criarApp } from './helpers'
import {
  abrirContagem,
  acompanhar,
  codigoDe,
  criarCenarioInventario,
  detalhesDe,
  esperar,
  itensDe,
  movimentoEmVoo,
  rotasDeContagem,
  type CenarioInventario,
  type Rotas,
} from './estoque-util'

/**
 * O estado inteiro do estoque, lido por fora do Nest: as linhas inteiras (`row_to_json`, todas as
 * colunas) das projeções e do livro de movimentos (F3-REV-06).
 */
async function fotografar(): Promise<string> {
  const cliente = new Client({ connectionString: process.env.DATABASE_URL })
  await cliente.connect()
  try {
    const linhas = async (sql: string) =>
      (await cliente.query<{ linha: unknown }>(sql)).rows.map((r) => r.linha)
    return JSON.stringify({
      unidades: await linhas('SELECT row_to_json(u) AS linha FROM unidade u ORDER BY u.id'),
      saldos: await linhas(
        'SELECT row_to_json(s) AS linha FROM saldo s ORDER BY s.variante_id, s.condicao, s.local_id',
      ),
      fora: await linhas(
        'SELECT row_to_json(f) AS linha FROM saldo_fora f ORDER BY f.variante_id, f.condicao, f.status',
      ),
      livro: await linhas('SELECT row_to_json(m) AS linha FROM movimento m ORDER BY m.seq'),
    })
  } finally {
    await cliente.end()
  }
}

describe('estoque: aprovação da contagem', () => {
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

  const saida = (unidades: string[]) =>
    mover(app, c.usuarioId, {
      tipo: 'SAIDA',
      unidades,
      saldos: [],
      parametros: { destino: 'EM_USO' },
      motivo: null,
      fotoIds: [],
    })
  const unidade = (id: string) =>
    prisma().unidade.findUniqueOrThrow({
      where: { id },
      select: { status: true, localId: true },
    })
  const movimentosDa = (contagemId: string) =>
    prisma().movimento.findMany({
      where: { origemRef: `contagem:${contagemId}` },
      orderBy: { seq: 'asc' },
    })
  const aprovar = async (id: string) => {
    const res = await rotas.aprovar(admin, id)
    expect(res.status, JSON.stringify(res.body)).toBe(200)
    return res.body as ResultadoAprovacao
  }

  /**
   * Contagem da Sala com tudo o que a classificação trata: falta (beca não lida), local trocado
   * (beca da Arara B lida na A), extraviada lida (volta), sobra e falta de saldo.
   */
  async function contagemComDivergencias(cega = true) {
    const [faltante, extraviada, conferida] = c.becasA
    if (faltante === undefined || extraviada === undefined || conferida === undefined) {
      throw new Error('cenário')
    }
    await saida([extraviada])
    await mover(app, c.usuarioId, {
      tipo: 'EXTRAVIO',
      unidades: [extraviada],
      saldos: [],
      parametros: {},
      motivo: 'Não voltou do evento',
      fotoIds: [],
    })
    // o estoque antes de a contagem existir: abrir, ler, contar, encerrar e reabrir não o mudam
    const antes = await fotografar()
    const contagem = await abrirContagem(rotas, almoxarife, { localId: c.sala, cega })
    const lerEm = async (localId: string, ids: string[]) => {
      const codigos = await Promise.all(ids.map((id) => codigoDe(app, id)))
      const res = await rotas.ler(almoxarife, contagem.id, localId, codigos)
      expect(res.status, JSON.stringify(res.body)).toBe(200)
    }
    await lerEm(c.araraA, [conferida, c.capeloA, c.becaB])
    await lerEm(c.araraB, [extraviada])
    const res = await rotas.contar(almoxarife, contagem.id, [
      { varianteId: c.faixaAzul, condicao: 'NOVA', localId: c.araraA, qtdContada: 12 },
      { varianteId: c.faixaAzul, condicao: 'USADA', localId: c.araraB, qtdContada: 3 },
    ])
    expect(res.status, JSON.stringify(res.body)).toBe(200)
    return { contagem, faltante, extraviada, conferida, antes }
  }

  it.each([
    ['cega', true],
    ['não cega', false],
  ])(
    'divergência não altera o estoque antes da aprovação (%s); a aprovação aplica tudo',
    async (_, cega) => {
      const { contagem, faltante, extraviada, conferida, antes } =
        await contagemComDivergencias(cega)
      // abrir, ler e contar (com falta, sobra, local trocado e extraviada lida) não mexeram em nada;
      // na não cega, a consulta com a contagem aberta classifica ao vivo, e também não mexe
      await rotas.buscar(admin, contagem.id)
      await itensDe(rotas, admin, contagem.id)
      await rotas.listar(admin)
      expect(await fotografar()).toBe(antes)

      expect((await rotas.encerrar(almoxarife, contagem.id)).status).toBe(200)
      expect(await fotografar()).toBe(antes)
      expect((await rotas.reabrir(almoxarife, contagem.id)).status).toBe(200)
      expect((await rotas.encerrar(almoxarife, contagem.id)).status).toBe(200)
      // consultas de revisão também não mexem em nada
      await rotas.buscar(admin, contagem.id)
      await itensDe(rotas, admin, contagem.id)
      expect(await fotografar()).toBe(antes)

      const resultado = await aprovar(contagem.id)
      expect(resultado.contagem.status).toBe('APROVADA')
      expect(resultado.movimentos).toEqual({ faltas: 2, sobras: 2, transferencias: 1 })
      expect(resultado.foraDoAjuste).toEqual({ alterados: 0, pendencias: 0 })
      expect(resultado.contagem.resumo).toEqual({
        OK: 2,
        FALTA: 2,
        SOBRA: 2,
        LOCAL: 1,
        PENDENCIA: 0,
        ALTERADO: 0,
      })

      expect(await unidade(faltante)).toEqual({ status: 'EXTRAVIADA', localId: null })
      expect(await unidade(extraviada)).toEqual({ status: 'DISPONIVEL', localId: c.araraB })
      expect(await unidade(c.becaB)).toEqual({ status: 'DISPONIVEL', localId: c.araraA })
      expect(await unidade(conferida)).toEqual({ status: 'DISPONIVEL', localId: c.araraA })
      const saldos = await prisma().saldo.findMany({
        where: { varianteId: c.faixaAzul },
        select: { condicao: true, localId: true, qtd: true },
        orderBy: { condicao: 'asc' },
      })
      expect(saldos).toEqual([
        { condicao: 'NOVA', localId: c.araraA, qtd: 12 },
        { condicao: 'USADA', localId: c.araraB, qtd: 3 },
      ])

      const movimentos = await movimentosDa(contagem.id)
      expect(movimentos.map((m) => m.tipo).sort()).toEqual([
        'AJUSTE_INVENTARIO',
        'AJUSTE_INVENTARIO',
        'AJUSTE_INVENTARIO',
        'AJUSTE_INVENTARIO',
        'TRANSFERENCIA_LOCAL',
      ])
      const gravada = await prisma().contagem.findUniqueOrThrow({ where: { id: contagem.id } })
      const ajuste = movimentos.filter((m) => m.tipo === 'AJUSTE_INVENTARIO')
      expect(new Set(ajuste.map((m) => m.operacaoId))).toEqual(new Set([gravada.operacaoAjusteId]))
      expect(gravada.aprovadaPorId).not.toBeNull()

      const itens = await prisma().contagemItem.findMany({ where: { contagemId: contagem.id } })
      expect(itens.every((i) => i.situacao !== null && i.qtdSistemaFinal !== null)).toBe(true)
      const doBalde = itens.find((i) => i.unidadeId === null && i.condicao === 'NOVA')
      expect(doBalde).toMatchObject({ situacao: 'SOBRA', divergencia: 2, qtdSistemaFinal: 10 })
    },
  )

  it('item alterado durante a contagem fica fora do ajuste como ALTERADO', async () => {
    const [lidaQueSaiu] = c.becasA
    if (lidaQueSaiu === undefined) throw new Error('cenário')
    // uma faixa usada sai antes da abertura, para voltar ao balde depois da contagem
    await mover(app, c.usuarioId, {
      tipo: 'SAIDA',
      unidades: [],
      saldos: [
        {
          varianteId: c.faixaAzul,
          condicao: 'USADA',
          statusDe: 'DISPONIVEL',
          localDeId: c.araraB,
          qtd: 1,
        },
      ],
      parametros: { destino: 'EM_USO' },
      motivo: null,
      fotoIds: [],
    })
    const contagem = await abrirContagem(rotas, admin, { localId: c.sala })
    await rotas.ler(admin, contagem.id, c.araraA, [await codigoDe(app, lidaQueSaiu)])
    await rotas.contar(admin, contagem.id, [
      { varianteId: c.faixaAzul, condicao: 'NOVA', localId: c.araraA, qtdContada: 10 },
      { varianteId: c.faixaAzul, condicao: 'USADA', localId: c.araraB, qtdContada: 4 },
    ])
    // depois da contagem: a beca lida sai e a faixa volta ao balde contado
    await saida([lidaQueSaiu])
    await mover(app, c.usuarioId, {
      tipo: 'RETORNO',
      unidades: [],
      saldos: [
        { varianteId: c.faixaAzul, condicao: 'USADA', statusDe: 'EM_USO', localDeId: null, qtd: 1 },
      ],
      parametros: { destino: 'DISPONIVEL', localParaId: c.araraB },
      motivo: null,
      fotoIds: [],
    })
    await rotas.encerrar(admin, contagem.id)
    const resultado = await aprovar(contagem.id)
    expect(resultado.foraDoAjuste.alterados).toBe(2)

    const itens = await itensDe(rotas, admin, contagem.id, { situacao: 'ALTERADO' })
    expect(itens.map((i) => i.unidade?.id ?? `${i.condicao}`).sort()).toEqual(
      [lidaQueSaiu, 'USADA'].sort(),
    )
    expect(itens.every((i) => i.divergencia === null)).toBe(true)
    expect(await unidade(lidaQueSaiu)).toEqual({ status: 'EM_USO', localId: null })
    // o balde voltou a 5 e não recebeu ajuste
    const usada = await prisma().saldo.findFirstOrThrow({
      where: { varianteId: c.faixaAzul, condicao: 'USADA', localId: c.araraB },
    })
    expect(usada.qtd).toBe(5)
  })

  it('peça em uso lida é pendência e não bloqueia; destino inativo bloqueia com itens.N', async () => {
    const [emUso] = c.becasA
    if (emUso === undefined) throw new Error('cenário')
    await saida([emUso])
    const contagem = await abrirContagem(rotas, admin, {
      localId: c.araraA,
      tipoPecaId: c.tipoBeca,
    })
    await rotas.ler(admin, contagem.id, c.araraA, [await codigoDe(app, emUso)])
    await rotas.encerrar(admin, contagem.id)

    // a beca da Arara B (fora do escopo) é lida na Arara A: vira transferência para lá. Depois a
    // Arara A fica inativa (direto no banco, pois ainda há peças nela): o destino bloqueia
    await rotas.reabrir(admin, contagem.id)
    await rotas.ler(admin, contagem.id, c.araraA, [await codigoDe(app, c.becaB)])
    await rotas.encerrar(admin, contagem.id)
    await prisma().local.update({ where: { id: c.araraA }, data: { ativo: false } })
    const antes = await fotografar()
    const barrada = await rotas.aprovar(admin, contagem.id)
    expect(barrada.status).toBe(409)
    const ordem = await prisma().contagemItem.findMany({
      where: { contagemId: contagem.id },
      orderBy: { id: 'asc' },
      select: { unidadeId: true },
    })
    const indice = ordem.findIndex((i) => i.unidadeId === c.becaB)
    expect(detalhesDe(barrada)).toEqual([
      {
        path: `itens.${indice}`,
        message: 'O local Arara A está inativo: reative ou reconte em outro local',
      },
    ])
    expect(await fotografar()).toBe(antes)
    expect((await prisma().contagem.findUniqueOrThrow({ where: { id: contagem.id } })).status).toBe(
      'EM_REVISAO',
    )

    await prisma().local.update({ where: { id: c.araraA }, data: { ativo: true } })
    const resultado = await aprovar(contagem.id)
    expect(resultado.foraDoAjuste.pendencias).toBe(1)
    expect(await unidade(emUso)).toEqual({ status: 'EM_USO', localId: null })
    const pendente = (await itensDe(rotas, admin, contagem.id, { situacao: 'PENDENCIA' }))[0]
    expect(pendente?.unidade?.id).toBe(emUso)
    const textoGravado = 'Está como Em uso no sistema: registre o retorno pela Movimentação'
    expect(pendente?.texto).toBe(textoGravado)
    expect(
      await prisma().contagemItem.findFirstOrThrow({
        where: { contagemId: contagem.id, unidadeId: emUso },
        select: { texto: true, caso: true },
      }),
    ).toEqual({ texto: textoGravado, caso: 7 })
    // a peça volta depois da aprovação: o relatório continua com o texto gravado, sem regerar
    await mover(app, c.usuarioId, {
      tipo: 'RETORNO',
      unidades: [emUso],
      saldos: [],
      parametros: { destino: 'DISPONIVEL', localParaId: c.araraA },
      motivo: null,
      fotoIds: [],
    })
    const depois = (await itensDe(rotas, admin, contagem.id, { situacao: 'PENDENCIA' }))[0]
    expect(depois?.texto).toBe(textoGravado)
  })

  it('segunda aprovação dá 409; ALMOXARIFE e ATENDENTE recebem 403', async () => {
    const contagem = await abrirContagem(rotas, admin, { localId: c.araraB })
    await rotas.encerrar(admin, contagem.id, true)
    expect((await rotas.aprovar(almoxarife, contagem.id)).status).toBe(403)
    const atendente = await sessaoDe(app, 'ATENDENTE')
    expect((await rotas.aprovar(atendente, contagem.id)).status).toBe(403)
    await aprovar(contagem.id)
    const segunda = await rotas.aprovar(admin, contagem.id)
    expect(segunda.status).toBe(409)
    expect(detalhesDe(segunda)[0]).toEqual({
      path: 'status',
      message: `A contagem ${contagem.numero} está aprovada: não pode mais mudar.`,
    })
    const cancelar = await rotas.cancelar(admin, contagem.id)
    expect(cancelar.status).toBe(409)
  })

  describe('concorrência', () => {
    it('duas aprovações paralelas: uma vence e há um só conjunto de movimentos', async () => {
      const { contagem } = await contagemComDivergencias()
      await rotas.encerrar(almoxarife, contagem.id)
      const respostas = await Promise.all([
        rotas.aprovar(admin, contagem.id),
        rotas.aprovar(admin, contagem.id),
        rotas.aprovar(admin, contagem.id),
      ])
      expect(respostas.map((r) => r.status).sort()).toEqual([200, 409, 409])
      const movimentos = await movimentosDa(contagem.id)
      expect(movimentos).toHaveLength(5)
      expect(
        new Set(movimentos.filter((m) => m.tipo === 'AJUSTE_INVENTARIO').map((m) => m.operacaoId))
          .size,
      ).toBe(1)
    })

    it('aprovar e cancelar em paralelo: só um vence', async () => {
      const { contagem } = await contagemComDivergencias()
      await rotas.encerrar(almoxarife, contagem.id)
      const [aprovacao, cancelamento] = await Promise.all([
        rotas.aprovar(admin, contagem.id),
        rotas.cancelar(admin, contagem.id),
      ])
      expect([aprovacao.status, cancelamento.status].sort()).toEqual([200, 409])
      const gravada = await prisma().contagem.findUniqueOrThrow({ where: { id: contagem.id } })
      const movimentos = await movimentosDa(contagem.id)
      if (gravada.status === 'APROVADA') expect(movimentos).toHaveLength(5)
      else expect(movimentos).toHaveLength(0)
    })

    it('aprovação em paralelo com a saída da peça faltante termina consistente', async () => {
      const [faltante] = c.becasA
      if (faltante === undefined) throw new Error('cenário')
      const contagem = await abrirContagem(rotas, admin, {
        localId: c.araraA,
        tipoPecaId: c.tipoBeca,
      })
      await rotas.encerrar(admin, contagem.id)
      const [aprovacao, mov] = await Promise.allSettled([aprovar(contagem.id), saida([faltante])])
      expect(aprovacao.status).toBe('fulfilled')
      const estado = await unidade(faltante)
      if (mov.status === 'fulfilled') {
        // a saída venceu: a aprovação viu o movimento depois da marca e deixou a peça de fora
        expect(estado).toEqual({ status: 'EM_USO', localId: null })
        const item = await prisma().contagemItem.findFirstOrThrow({
          where: { contagemId: contagem.id, unidadeId: faltante },
        })
        expect(item.situacao).toBe('ALTERADO')
      } else {
        // a aprovação venceu: a peça foi dada como extraviada e a saída foi recusada
        expect(estado).toEqual({ status: 'EXTRAVIADA', localId: null })
      }
    })

    it('unidade transferida para fora do escopo antes da aprovação nunca vira EXTRAVIADA', async () => {
      const [transferida, paralela] = c.becasA
      if (transferida === undefined || paralela === undefined) throw new Error('cenário')
      const contagem = await abrirContagem(rotas, admin, {
        localId: c.araraA,
        tipoPecaId: c.tipoBeca,
      })
      await rotas.encerrar(admin, contagem.id)
      const transferir = (id: string) =>
        mover(app, c.usuarioId, {
          tipo: 'TRANSFERENCIA_LOCAL',
          unidades: [id],
          saldos: [],
          parametros: { localParaId: c.deposito },
          motivo: null,
          fotoIds: [],
        })
      await transferir(transferida)
      const [, mov] = await Promise.allSettled([aprovar(contagem.id), transferir(paralela)])
      expect(await unidade(transferida)).toEqual({ status: 'DISPONIVEL', localId: c.deposito })
      const estado = await unidade(paralela)
      if (mov.status === 'fulfilled') {
        expect(estado).toEqual({ status: 'DISPONIVEL', localId: c.deposito })
      } else {
        expect(estado.status).toBe('EXTRAVIADA')
      }
    })

    it('contar um balde com uma saída dele em voo: a contagem espera a trava e marca depois', async () => {
      const contagem = await abrirContagem(rotas, admin, {
        localId: c.araraA,
        tipoPecaId: c.tipoFaixa,
      })
      // a transação do motor fica aberta, com a linha do saldo travada e o seq já reservado
      const voo = movimentoEmVoo(app, c.usuarioId, {
        tipo: 'SAIDA',
        unidades: [],
        saldos: [
          {
            varianteId: c.faixaAzul,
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
      await voo.dentro

      let respondeu = false
      const contando = rotas
        .contar(admin, contagem.id, [
          { varianteId: c.faixaAzul, condicao: 'NOVA', localId: c.araraA, qtdContada: 8 },
        ])
        .then((res) => {
          respondeu = true
          return res
        })
      await esperar(400)
      expect(respondeu).toBe(false)

      voo.soltar()
      await voo.fim
      const res = await contando
      expect(res.status, JSON.stringify(res.body)).toBe(200)
      const saidaSeq = await prisma().movimento.findFirstOrThrow({
        where: { tipo: 'SAIDA', varianteId: c.faixaAzul },
        select: { seq: true },
      })
      const item = await prisma().contagemItem.findFirstOrThrow({
        where: { contagemId: contagem.id, unidadeId: null, condicao: 'NOVA' },
      })
      expect(item.seqContagem).toBeGreaterThanOrEqual(saidaSeq.seq)

      // contado 8 depois da saída de 2 (10 - 2): confere, sem sobra nem alteração
      await rotas.encerrar(admin, contagem.id)
      const resultado = await aprovar(contagem.id)
      expect(resultado.movimentos).toEqual({ faltas: 0, sobras: 0, transferencias: 0 })
      expect(resultado.contagem.resumo).toMatchObject({ OK: 1, SOBRA: 0, ALTERADO: 0 })
    })

    it('aprovação espera a saída em voo da peça faltante, repete e a deixa como ALTERADO', async () => {
      const [faltante] = c.becasA
      if (faltante === undefined) throw new Error('cenário')
      const contagem = await abrirContagem(rotas, admin, {
        localId: c.araraA,
        tipoPecaId: c.tipoBeca,
      })
      await rotas.encerrar(admin, contagem.id)
      const voo = movimentoEmVoo(app, c.usuarioId, {
        tipo: 'SAIDA',
        unidades: [faltante],
        saldos: [],
        parametros: { destino: 'EM_USO' },
        motivo: null,
        fotoIds: [],
      })
      await voo.dentro
      const aprovando = acompanhar(rotas.aprovar(admin, contagem.id))
      await esperar(500)
      // o motor da aprovação pede a mesma linha da unidade: espera a saída confirmar
      expect(aprovando.estado.respondeu).toBe(false)
      voo.soltar()
      await voo.fim
      const res = await aprovando.resultado
      expect(res.status, JSON.stringify(res.body)).toBe(200)
      const corpo = res.body as ResultadoAprovacao
      // na nova tentativa a aprovação vê a saída depois da marca e deixa a peça fora do ajuste
      expect(corpo.foraDoAjuste.alterados).toBe(1)
      expect(corpo.movimentos.faltas).toBe(2)
      expect(await unidade(faltante)).toEqual({ status: 'EM_USO', localId: null })
      const item = await prisma().contagemItem.findFirstOrThrow({
        where: { contagemId: contagem.id, unidadeId: faltante },
      })
      expect(item.situacao).toBe('ALTERADO')
    })

    it('ler uma unidade com uma saída dela em voo: a leitura espera a trava e marca depois', async () => {
      const [lida] = c.becasA
      if (lida === undefined) throw new Error('cenário')
      // unidade esperada (está no retrato): a leitura só atualiza o item, sem checar a FK
      const contagem = await abrirContagem(rotas, admin, {
        localId: c.araraA,
        tipoPecaId: c.tipoBeca,
        cega: false,
      })
      const codigo = await codigoDe(app, lida)
      const voo = movimentoEmVoo(app, c.usuarioId, {
        tipo: 'SAIDA',
        unidades: [lida],
        saldos: [],
        parametros: { destino: 'EM_USO' },
        motivo: null,
        fotoIds: [],
      })
      await voo.dentro
      const lendo = acompanhar(rotas.ler(admin, contagem.id, c.araraA, [codigo]))
      await esperar(400)
      // a leitura trava a linha da unidade (FOR SHARE) antes de ler a marca: espera a saída
      expect(lendo.estado.respondeu).toBe(false)
      voo.soltar()
      await voo.fim
      const res = await lendo.resultado
      expect(res.status, JSON.stringify(res.body)).toBe(200)
      const saidaSeq = await prisma().movimento.findFirstOrThrow({
        where: { tipo: 'SAIDA', unidadeId: lida },
        select: { seq: true },
      })
      const item = await prisma().contagemItem.findFirstOrThrow({
        where: { contagemId: contagem.id, unidadeId: lida },
      })
      expect(item.seqContagem).toBeGreaterThanOrEqual(saidaSeq.seq)

      // lida depois da saída: a peça está em uso, é pendência (caso 7), não alteração nem sobra
      await rotas.encerrar(admin, contagem.id)
      const resultado = await aprovar(contagem.id)
      expect(resultado.foraDoAjuste).toEqual({ alterados: 0, pendencias: 1 })
      expect(await unidade(lida)).toEqual({ status: 'EM_USO', localId: null })
    })

    it('balde sem linha em saldo: transferência em voo para ele deixa o item ALTERADO, sem falta', async () => {
      const contagem = await abrirContagem(rotas, admin, {
        localId: c.araraA,
        tipoPecaId: c.tipoFaixa,
      })
      // transferência de 3 faixas usadas da Arara B para a A: cria a linha (USADA, Arara A), ainda
      // sem confirmar. Não há linha para a contagem travar
      const voo = movimentoEmVoo(app, c.usuarioId, {
        tipo: 'TRANSFERENCIA_LOCAL',
        unidades: [],
        saldos: [
          {
            varianteId: c.faixaAzul,
            condicao: 'USADA',
            statusDe: 'DISPONIVEL',
            localDeId: c.araraB,
            qtd: 3,
          },
        ],
        parametros: { localParaId: c.araraA },
        motivo: null,
        fotoIds: [],
      })
      await voo.dentro
      // outro movimento, sem relação com o balde, confirma depois com seq maior
      await saida([c.capeloA])
      // o contador não vê as usadas (ainda em trânsito) e conta zero; conta as novas: 10
      const contando = acompanhar(
        rotas.contar(admin, contagem.id, [
          { varianteId: c.faixaAzul, condicao: 'USADA', localId: c.araraA, qtdContada: 0 },
          { varianteId: c.faixaAzul, condicao: 'NOVA', localId: c.araraA, qtdContada: 10 },
        ]),
      )
      await esperar(400)
      // sem linha não há trava: a gravação não espera
      expect(contando.estado.respondeu).toBe(true)
      voo.soltar()
      await voo.fim
      expect((await contando.resultado).status).toBe(200)

      // a marca do balde sem linha é a da abertura: a transferência confirmada depois o altera
      const semLinha = await prisma().contagemItem.findFirstOrThrow({
        where: { contagemId: contagem.id, unidadeId: null, condicao: 'USADA' },
      })
      const gravada = await prisma().contagem.findUniqueOrThrow({ where: { id: contagem.id } })
      expect(semLinha.seqContagem).toBe(gravada.seqAbertura)
      await rotas.encerrar(admin, contagem.id)
      const resultado = await aprovar(contagem.id)
      expect(resultado.movimentos).toEqual({ faltas: 0, sobras: 0, transferencias: 0 })
      expect(resultado.foraDoAjuste.alterados).toBe(1)
      const usada = await prisma().saldo.findFirstOrThrow({
        where: { varianteId: c.faixaAzul, condicao: 'USADA', localId: c.araraA },
      })
      expect(usada.qtd).toBe(3)
    })
  })

  it('a resposta da aprovação segue o contrato do shared', async () => {
    const { contagem } = await contagemComDivergencias()
    await rotas.encerrar(almoxarife, contagem.id)
    const resultado = await aprovar(contagem.id)
    expect(resultadoAprovacaoSchema.safeParse(resultado).success).toBe(true)
    const detalhe = (await rotas.buscar(admin, contagem.id)).body as Contagem
    expect(detalhe.operacaoAjusteId).not.toBeNull()
  })
})
