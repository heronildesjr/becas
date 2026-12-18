import type { NestExpressApplication } from '@nestjs/platform-express'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { conferirConsistencia, criarCenario, darEntrada, type Cenario } from './almoxarifado-util'
import { contarLinhas, item, servicoDe } from './disponibilidade-util'
import { criarApp } from './helpers'

// RN-04 e CONTEXT §4.4 item 3: a trava consultiva por variante serializa as reservas. N fica
// abaixo do pool de conexões (10), para as chamadas disputarem a trava e não a fila do pool.
const N = 8

describe('disponibilidade: concorrência', () => {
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

  it(`${N} reservas paralelas para a última peça: exatamente 1 sucesso e ${N - 1} recusas por vaga`, async () => {
    // Várias rodadas, cada uma com a última peça de um período diferente: sem a trava, alguma
    // rodada deixa passar mais de uma (conferido tirando a trava).
    await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 1 })
    const RODADAS = 4
    for (let rodada = 0; rodada < RODADAS; rodada += 1) {
      const retirada = 10 + rodada * 10
      const resultados = await Promise.all(
        Array.from({ length: N }, (_, i) =>
          servicoDe(app).reservar([item(c.unitaria, 1, retirada, retirada + 2 + (i % 3))], {
            origemRef: `teste:paralela:${rodada}:${i}`,
          }),
        ),
      )
      expect(resultados.filter((r) => r.ok)).toHaveLength(1)
      const recusas = resultados.filter((r) => !r.ok)
      expect(recusas).toHaveLength(N - 1)
      for (const r of recusas) expect(r).toMatchObject({ ok: false, recusas: [{ livre: 0 }] })
    }
    expect(await contarLinhas(app)).toEqual({ reservas: RODADAS, negativas: RODADAS * (N - 1) })
  })

  it('com 3 peças e pedidos de 2, só um pedido cabe; a soma nunca passa da capacidade', async () => {
    await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 3 })
    const resultados = await Promise.all(
      Array.from({ length: N }, (_, i) =>
        servicoDe(app).reservar([item(c.quantidade, 2, 20, 21)], { origemRef: `teste:q:${i}` }),
      ),
    )
    expect(resultados.filter((r) => r.ok)).toHaveLength(1)
  })

  it('reservas de várias variantes em ordem cruzada não se travam (trava em ordem de id)', async () => {
    await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 50 })
    await darEntrada(app, c, { varianteId: c.quantidadeB, localId: c.salaA, qtd: 50 })
    const resultados = await Promise.all(
      Array.from({ length: N }, (_, i) =>
        servicoDe(app).reservar(
          i % 2 === 0
            ? [item(c.quantidade, 1, 5, 6), item(c.quantidadeB, 1, 5, 6)]
            : [item(c.quantidadeB, 1, 5, 6), item(c.quantidade, 1, 5, 6)],
          { origemRef: `teste:cruzada:${i}` },
        ),
      ),
    )
    expect(resultados.every((r) => r.ok)).toBe(true)
    expect(await contarLinhas(app)).toEqual({ reservas: 2 * N, negativas: 0 })
  })
})
