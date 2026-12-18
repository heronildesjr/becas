import type { NestExpressApplication } from '@nestjs/platform-express'
import { codigoGeradoValido, type AlvoSaldo } from '@becas/shared'
import { Client } from 'pg'
import request from 'supertest'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { ErroApi } from '../src/comum/erro-api'
import { PrismaService } from '../src/prisma/prisma.service'
import {
  conferirConsistencia,
  criarCenario,
  criarLocal,
  darEntrada,
  estoqueDe,
  mover,
  type Cenario,
} from './almoxarifado-util'
import { sessaoDe } from './catalogo-util'
import { criarApp } from './helpers'

type Desfecho = { ok: true } | { ok: false; status: number; erro: unknown }

/** Roda a operação e separa sucesso de falha, sem deixar nada escapar como rejeição solta. */
async function tentar(operacao: () => Promise<unknown>): Promise<Desfecho> {
  try {
    await operacao()
    return { ok: true }
  } catch (erro) {
    return { ok: false, status: erro instanceof ErroApi ? erro.getStatus() : 0, erro }
  }
}

const esperar = (ms: number) => new Promise<void>((resolver) => setTimeout(resolver, ms))

/** Deadlocks que o Postgres contou no banco de teste. As estatísticas sobem com um pequeno atraso. */
async function deadlocksDoBanco(): Promise<number> {
  await esperar(1500)
  const cliente = new Client({ connectionString: process.env.DATABASE_URL })
  await cliente.connect()
  try {
    const { rows } = await cliente.query<{ d: string }>(
      'SELECT deadlocks::text AS d FROM pg_stat_database WHERE datname = current_database()',
    )
    return Number(rows[0]?.d ?? 0)
  } finally {
    await cliente.end()
  }
}

const sucessos = (r: Desfecho[]) => r.filter((x) => x.ok).length
/** Toda falha tem de ser um 409 tratado; qualquer outra coisa é defeito do motor. */
function exigirSoConflitos(r: Desfecho[]): void {
  for (const x of r) {
    if (!x.ok) expect(x.status, String(x.erro)).toBe(409)
  }
}

describe('almoxarifado: concorrência', () => {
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

  const alvo = (qtd: number, localDeId: string = c.salaA): AlvoSaldo => ({
    varianteId: c.quantidade,
    condicao: 'NOVA',
    statusDe: 'DISPONIVEL',
    localDeId,
    qtd,
  })

  it('saldo disputado: 5 peças e 12 saídas em paralelo nunca passam do que existe', async () => {
    await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 5 })
    const r = await Promise.all(
      Array.from({ length: 12 }, () =>
        tentar(() =>
          mover(app, c.usuarioId, {
            tipo: 'SAIDA',
            unidades: [],
            saldos: [alvo(1)],
            parametros: { destino: 'EM_USO' },
            motivo: null,
            fotoIds: [],
          }),
        ),
      ),
    )
    exigirSoConflitos(r)
    const ok = sucessos(r)
    expect(ok).toBeGreaterThan(0)
    expect(ok).toBeLessThanOrEqual(5)
    const { saldos, fora } = await estoqueDe(app, c.quantidade)
    const disponivel = saldos.reduce((soma, s) => soma + s.qtd, 0)
    const emUso = fora.reduce((soma, s) => soma + s.qtd, 0)
    expect(disponivel).toBe(5 - ok)
    expect(emUso).toBe(ok)
    expect(await prisma().movimento.count({ where: { tipo: 'SAIDA' } })).toBe(ok)
  })

  it('saldo de 5 e 2 saídas de 1 em paralelo: exatamente 2 sucessos', async () => {
    await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 5 })
    const r = await Promise.all(
      Array.from({ length: 2 }, () =>
        tentar(() =>
          mover(app, c.usuarioId, {
            tipo: 'SAIDA',
            unidades: [],
            saldos: [alvo(1)],
            parametros: { destino: 'EM_USO' },
            motivo: null,
            fotoIds: [],
          }),
        ),
      ),
    )
    expect(r.filter((x) => !x.ok)).toEqual([])
    expect(sucessos(r)).toBe(2)
    const { saldos, fora } = await estoqueDe(app, c.quantidade)
    expect(saldos.reduce((soma, s) => soma + s.qtd, 0)).toBe(3)
    expect(fora.reduce((soma, s) => soma + s.qtd, 0)).toBe(2)
  })

  it('mesma unidade: 8 saídas em paralelo, uma só vence', async () => {
    await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 1 })
    const unidade = await prisma().unidade.findFirstOrThrow()
    const r = await Promise.all(
      Array.from({ length: 8 }, () =>
        tentar(() =>
          mover(app, c.usuarioId, {
            tipo: 'SAIDA',
            unidades: [unidade.id],
            saldos: [],
            parametros: { destino: 'EM_USO' },
            motivo: null,
            fotoIds: [],
          }),
        ),
      ),
    )
    exigirSoConflitos(r)
    expect(sucessos(r)).toBe(1)
    expect(await prisma().movimento.count({ where: { tipo: 'SAIDA' } })).toBe(1)
    expect((await prisma().unidade.findUniqueOrThrow({ where: { id: unidade.id } })).status).toBe(
      'EM_USO',
    )
  })

  it('6 entradas de 20 unidades em paralelo: todas terminam, 120 códigos distintos e válidos', async () => {
    const r = await Promise.all(
      Array.from({ length: 6 }, () =>
        tentar(() => darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 20 })),
      ),
    )
    expect(r.filter((x) => !x.ok)).toEqual([])
    const unidades = await prisma().unidade.findMany({ select: { codigo: true } })
    expect(unidades).toHaveLength(120)
    const codigos = new Set(unidades.map((u) => u.codigo))
    expect(codigos.size).toBe(120)
    for (const codigo of codigos) expect(codigoGeradoValido(codigo), codigo).toBe(true)
  })

  it('transferências cruzadas de 30 unidades em ordens opostas não travam', async () => {
    await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 30 })
    const salaC = await criarLocal(app, { nome: 'Sala C' })
    const ids = (
      await prisma().unidade.findMany({ select: { id: true }, orderBy: { id: 'asc' } })
    ).map((u) => u.id)
    const primeiras = ids.slice(0, 20)
    const ultimas = ids.slice(10).reverse()
    const deadlocksAntes = await deadlocksDoBanco()
    const inicio = Date.now()
    const r = await Promise.all([
      tentar(() =>
        mover(app, c.usuarioId, {
          tipo: 'TRANSFERENCIA_LOCAL',
          unidades: primeiras,
          saldos: [],
          parametros: { localParaId: c.salaB },
          motivo: null,
          fotoIds: [],
        }),
      ),
      tentar(() =>
        mover(app, c.usuarioId, {
          tipo: 'TRANSFERENCIA_LOCAL',
          unidades: ultimas,
          saldos: [],
          parametros: { localParaId: salaC.id },
          motivo: null,
          fotoIds: [],
        }),
      ),
    ])
    expect(Date.now() - inicio).toBeLessThan(15_000)
    // as duas passam: a que perde a corrida refaz a operação inteira e termina
    expect(r.filter((x) => !x.ok)).toEqual([])
    expect(sucessos(r)).toBe(2)
    expect(await prisma().unidade.count({ where: { localId: c.salaA } })).toBe(0)
    expect(await deadlocksDoBanco()).toBe(deadlocksAntes)
  }, 30_000)

  it('rastreio do tipo contra a primeira entrada: nunca as duas vencem com estados incoerentes', async () => {
    const admin = await sessaoDe(app, 'ADMIN')
    const tipoId = (
      await prisma().variante.findUniqueOrThrow({
        where: { id: c.quantidade },
        select: { modelo: { select: { tipoPecaId: true } } },
      })
    ).modelo.tipoPecaId
    // a tela viu o tipo por quantidade: a entrada carrega esse rastreio como esperado
    const [entrada, troca] = await Promise.all([
      tentar(() =>
        darEntrada(app, c, {
          varianteId: c.quantidade,
          localId: c.salaA,
          qtd: 4,
          rastreioEsperado: 'QUANTIDADE',
        }),
      ),
      request(app.getHttpServer())
        .patch(`/api/catalogo/tipos/${tipoId}`)
        .set('Authorization', admin)
        .send({ rastreio: 'UNITARIO', limiaresReavaliacao: [10] }),
    ])
    expect([200, 409]).toContain(troca.status)
    // nunca os dois sucessos: ou a entrada vence e a troca é recusada, ou a troca vence e a entrada é recusada
    expect(entrada.ok && troca.status === 200).toBe(false)
    const { unidades, saldos } = await estoqueDe(app, c.quantidade)
    if (entrada.ok) {
      expect(troca.status).toBe(409)
      expect((troca.body as { details?: { path: string }[] }).details?.[0]?.path).toBe('rastreio')
      expect(saldos.reduce((soma, s) => soma + s.qtd, 0)).toBe(4)
      expect(unidades).toHaveLength(0)
    } else {
      expect(entrada.status).toBe(409)
      expect(troca.status).toBe(200)
      expect(saldos).toHaveLength(0)
      expect(unidades).toHaveLength(0)
    }
    // a consistência (no afterEach) confere que o livro bate com o rastreio final
  })

  it('desativar o local contra um movimento para ele: o local inativo nunca recebe peça', async () => {
    await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 2 })
    const alvoLocal = await criarLocal(app, { nome: 'Sala D' })
    const admin = await sessaoDe(app, 'ADMIN')
    const unidades = await prisma().unidade.findMany({ select: { id: true } })
    const [desativar, mover1] = await Promise.all([
      request(app.getHttpServer())
        .patch(`/api/almoxarifado/locais/${alvoLocal.id}`)
        .set('Authorization', admin)
        .send({ ativo: false }),
      tentar(() =>
        mover(app, c.usuarioId, {
          tipo: 'TRANSFERENCIA_LOCAL',
          unidades: unidades.map((u) => u.id),
          saldos: [],
          parametros: { localParaId: alvoLocal.id },
          motivo: null,
          fotoIds: [],
        }),
      ),
    ])
    expect([200, 409]).toContain(desativar.status)
    if (!mover1.ok) expect(mover1.status).toBe(409)
    const local = await prisma().local.findUniqueOrThrow({ where: { id: alvoLocal.id } })
    const dentro = await prisma().unidade.count({ where: { localId: alvoLocal.id } })
    // nunca os dois sucessos: local inativo com peça dentro
    expect(!local.ativo && dentro > 0).toBe(false)
    expect(desativar.status === 200 && mover1.ok).toBe(false)
    // o conflito resolve para um dos lados, sem meio-termo
    expect(desativar.status === 200 || mover1.ok).toBe(true)
  })

  it('duas correções da mesma baixa: só uma vence', async () => {
    await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 5 })
    await mover(app, c.usuarioId, {
      tipo: 'BAIXA',
      unidades: [],
      saldos: [alvo(2)],
      motivoBaixa: 'AVARIA',
      motivo: 'Baixa por engano',
      fotoIds: [],
    })
    const baixa = await prisma().movimento.findFirstOrThrow({ where: { tipo: 'BAIXA' } })
    const r = await Promise.all(
      Array.from({ length: 2 }, () =>
        tentar(() =>
          darEntrada(app, c, {
            varianteId: c.quantidade,
            localId: c.salaA,
            qtd: 2,
            condicao: 'USADA',
            tipo: 'ENTRADA_LEGADO',
            corrigeBaixaId: baixa.id,
          }),
        ),
      ),
    )
    exigirSoConflitos(r)
    expect(sucessos(r)).toBe(1)
    expect(
      await prisma().movimento.count({
        where: { tipo: 'ENTRADA_LEGADO', origemRef: `baixa:${baixa.id}` },
      }),
    ).toBe(1)
  })

  it('o banco recusa saldo negativo mesmo sem passar pelo motor', async () => {
    await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 3 })
    const url = process.env.DATABASE_URL
    expect(url).toBeDefined()
    const cliente = new Client({ connectionString: url })
    await cliente.connect()
    try {
      await cliente.query('BEGIN')
      await expect(cliente.query('UPDATE saldo SET qtd = -1')).rejects.toThrow(
        /saldo_qtd_nao_negativa/,
      )
      await cliente.query('ROLLBACK')
    } finally {
      await cliente.end()
    }
  })

  it('3 transferências de unidades diferentes para o mesmo local vencem todas', async () => {
    await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 3 })
    const ids = (
      await prisma().unidade.findMany({ select: { id: true }, orderBy: { id: 'asc' } })
    ).map((u) => u.id)
    const r = await Promise.all(
      ids.map((id) =>
        tentar(() =>
          mover(app, c.usuarioId, {
            tipo: 'TRANSFERENCIA_LOCAL',
            unidades: [id],
            saldos: [],
            parametros: { localParaId: c.salaB },
            motivo: null,
            fotoIds: [],
          }),
        ),
      ),
    )
    expect(r.filter((x) => !x.ok)).toEqual([])
    expect(await prisma().unidade.count({ where: { localId: c.salaB } })).toBe(3)
  })
})
