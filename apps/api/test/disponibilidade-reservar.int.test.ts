import type { NestExpressApplication } from '@nestjs/platform-express'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { PrismaService } from '../src/prisma/prisma.service'
import { conferirConsistencia, criarCenario, darEntrada, type Cenario } from './almoxarifado-util'
import { contarLinhas, dia, item, servicoDe } from './disponibilidade-util'
import { criarApp } from './helpers'

// Tipo Beca do cenário: buffers padrão (preparação 1 dia, higienização 2), mínima USADA.
// Reserva com retirada em D e devolução em D+2 bloqueia de D−1 a D+4.

describe('disponibilidade: reservar, hold, confirmar e liberar', () => {
  let app: NestExpressApplication
  let c: Cenario
  const prisma = () => app.get(PrismaService)
  const ctx = (extra = {}) => ({ origemRef: 'teste:reserva', ...extra })

  beforeAll(async () => {
    app = await criarApp()
  })
  afterAll(async () => {
    await app.close()
  })
  beforeEach(async () => {
    c = await criarCenario(app)
    await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 2 })
  })
  afterEach(async () => {
    await conferirConsistencia(app)
  })

  it('grava a reserva com o período de bloqueio calculado (RN-02)', async () => {
    const r = await servicoDe(app).reservar([item(c.unitaria, 2, 10, 12)], ctx())
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.reservas).toEqual([
      expect.objectContaining({
        varianteId: c.unitaria,
        qtd: 2,
        condicaoMinima: 'USADA',
        retirada: dia(10),
        devolucao: dia(12),
        inicio: dia(9),
        fim: dia(14),
        expiraEm: null,
        origemRef: 'teste:reserva',
      }),
    ])
  })

  it('o último dia de higienização fica bloqueado; o dia seguinte é livre', async () => {
    await servicoDe(app).reservarOuFalhar([item(c.unitaria, 2, 10, 12)], ctx())
    // Bloqueio da primeira: D9..D14. Retirada em D16 bloqueia a partir de D15: adjacente, cabe.
    const adjacente = await servicoDe(app).reservar([item(c.unitaria, 2, 16, 16)], ctx())
    expect(adjacente.ok).toBe(true)
    // Retirada em D15 bloqueia a partir de D14, o último dia de higienização da primeira.
    const cruzando = await servicoDe(app).reservar([item(c.unitaria, 1, 15, 15)], ctx())
    expect(cruzando).toEqual({
      ok: false,
      recusas: [{ indice: 0, varianteId: c.unitaria, qtd: 1, livre: 0, diaFalta: dia(14) }],
    })
  })

  it('a recusa grava a negativa e nenhuma reserva (RN-09)', async () => {
    const r = await servicoDe(app).reservar(
      [item(c.unitaria, 3, 10, 12)],
      ctx({ usuarioId: c.usuarioId }),
    )
    expect(r.ok).toBe(false)
    expect(await contarLinhas(app)).toEqual({ reservas: 0, negativas: 1 })
    const negativa = await prisma().demandaNegada.findFirstOrThrow()
    expect(negativa).toMatchObject({
      varianteId: c.unitaria,
      qtd: 3,
      livre: 2,
      condicaoMinima: 'USADA',
      origemRef: 'teste:reserva',
      usuarioId: c.usuarioId,
    })
    expect(negativa.diaFalta.toISOString().slice(0, 10)).toBe(dia(9))
  })

  it('vários itens: tudo ou nada, e os itens da mesma chamada disputam a mesma vaga', async () => {
    const r = await servicoDe(app).reservar(
      [item(c.unitaria, 1, 10, 12), item(c.quantidade, 1, 10, 12), item(c.unitaria, 2, 11, 11)],
      ctx(),
    )
    expect(r.ok).toBe(false)
    if (r.ok) return
    // capelo sem estoque e a terceira (2 becas, das quais 1 já foi pedida no item 0) não cabem
    expect(r.recusas.map((x) => [x.indice, x.livre])).toEqual([
      [1, 0],
      [2, 1],
    ])
    expect(await contarLinhas(app)).toEqual({ reservas: 0, negativas: 2 })
  })

  it('reservarOuFalhar devolve 409 com o caminho do item e o dia sem vaga', async () => {
    await expect(
      servicoDe(app).reservarOuFalhar(
        [item(c.unitaria, 1, 5, 5), item(c.unitaria, 5, 10, 12)],
        ctx(),
      ),
    ).rejects.toMatchObject({
      codigo: 'CONFLITO',
      detalhes: [
        { path: 'itens.1.qtd', message: expect.stringContaining('cabem 2 de 5') as string },
      ],
    })
  })

  it('valida as datas e a variante antes de qualquer gravação', async () => {
    await expect(
      servicoDe(app).reservar([item(c.unitaria, 1, -1, 2)], ctx()),
    ).rejects.toMatchObject({
      codigo: 'VALIDACAO',
      detalhes: [{ path: 'itens.0.retirada' }],
    })
    await expect(
      servicoDe(app).reservar(
        [{ ...item(c.unitaria, 1, 3, 4), varianteId: '019e0000-0000-7000-8000-000000000000' }],
        ctx(),
      ),
    ).rejects.toMatchObject({ codigo: 'VALIDACAO', detalhes: [{ path: 'itens.0.varianteId' }] })
    expect(await contarLinhas(app)).toEqual({ reservas: 0, negativas: 0 })
  })

  it('o período gravado não muda quando o buffer do tipo muda depois (D-127)', async () => {
    const [reserva] = await servicoDe(app).reservarOuFalhar([item(c.unitaria, 1, 10, 12)], ctx())
    const tipo = await prisma().variante.findUniqueOrThrow({
      where: { id: c.unitaria },
      select: { modelo: { select: { tipoPecaId: true } } },
    })
    await prisma().tipoPeca.update({
      where: { id: tipo.modelo.tipoPecaId },
      data: { prepDias: 5, higienizacaoDias: 7 },
    })
    const depois = await prisma().reserva.findUniqueOrThrow({ where: { id: reserva?.id ?? '' } })
    expect([depois.inicio, depois.fim].map((d) => d.toISOString().slice(0, 10))).toEqual([
      dia(9),
      dia(14),
    ])
  })

  describe('hold do carrinho (RN-05)', () => {
    it('conta enquanto vale e deixa de contar quando expira, sem job', async () => {
      const hold = await servicoDe(app).reservarOuFalhar(
        [item(c.unitaria, 2, 10, 12)],
        ctx({ holdMinutos: 15 }),
      )
      expect(hold[0]?.expiraEm).not.toBeNull()
      expect((await servicoDe(app).reservar([item(c.unitaria, 1, 10, 12)], ctx())).ok).toBe(false)
      // o tempo passa: o banco decide pela própria hora
      await prisma().$executeRaw`UPDATE reserva SET expira_em = now() - interval '1 second'`
      expect((await servicoDe(app).reservar([item(c.unitaria, 2, 10, 12)], ctx())).ok).toBe(true)
    })

    it('confirmar hold válido tira a validade; hold expirado sem vaga vira negativa', async () => {
      const [h1] = await servicoDe(app).reservarOuFalhar(
        [item(c.unitaria, 1, 10, 12)],
        ctx({ holdMinutos: 15 }),
      )
      const r1 = await servicoDe(app).confirmar([h1?.id ?? ''], ctx())
      expect(r1.ok && r1.reservas[0]?.expiraEm).toBeNull()

      const [h2] = await servicoDe(app).reservarOuFalhar(
        [item(c.unitaria, 1, 10, 12)],
        ctx({ holdMinutos: 15 }),
      )
      await prisma()
        .$executeRaw`UPDATE reserva SET expira_em = now() - interval '1 second' WHERE id = ${h2?.id ?? ''}::uuid`
      // enquanto expirado, outro cliente pega a última peça
      await servicoDe(app).reservarOuFalhar([item(c.unitaria, 1, 11, 11)], ctx())
      const r2 = await servicoDe(app).confirmar([h2?.id ?? ''], ctx())
      expect(r2).toMatchObject({ ok: false, recusas: [{ indice: 0, livre: 0 }] })
      expect((await contarLinhas(app)).negativas).toBe(1)
    })

    it('hold expirado com vaga é confirmado de novo', async () => {
      const [h] = await servicoDe(app).reservarOuFalhar(
        [item(c.unitaria, 2, 10, 12)],
        ctx({ holdMinutos: 15 }),
      )
      await prisma().$executeRaw`UPDATE reserva SET expira_em = now() - interval '1 second'`
      const r = await servicoDe(app).confirmar([h?.id ?? ''], ctx())
      expect(r.ok && r.reservas.map((x) => x.expiraEm)).toEqual([null])
    })
  })

  it('liberar devolve a vaga na hora, é idempotente e não confirma depois', async () => {
    const [r] = await servicoDe(app).reservarOuFalhar([item(c.unitaria, 2, 10, 12)], ctx())
    const id = r?.id ?? ''
    expect(
      await servicoDe(app).liberar([id], { motivo: 'Pedido cancelado', usuarioId: c.usuarioId }),
    ).toEqual({
      liberadas: 1,
    })
    expect(await servicoDe(app).liberar([id], { motivo: 'De novo' })).toEqual({ liberadas: 0 })
    expect((await servicoDe(app).reservar([item(c.unitaria, 2, 10, 12)], ctx())).ok).toBe(true)
    await expect(servicoDe(app).confirmar([id], ctx())).rejects.toMatchObject({
      codigo: 'VALIDACAO',
      detalhes: [{ path: 'reservaIds.0' }],
    })
  })
})
