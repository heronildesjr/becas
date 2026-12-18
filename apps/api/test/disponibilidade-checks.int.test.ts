import type { NestExpressApplication } from '@nestjs/platform-express'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { PrismaService } from '../src/prisma/prisma.service'
import { conferirConsistencia, criarCenario, darEntrada, type Cenario } from './almoxarifado-util'
import { dia, item, servicoDe } from './disponibilidade-util'
import { criarApp } from './helpers'

// Rede no banco (migration 0013): exclusion constraint da alocação e CHECKs. Grava direto por SQL,
// de propósito, para provar que o banco recusa mesmo sem o service.

describe('disponibilidade: constraints do banco', () => {
  let app: NestExpressApplication
  let c: Cenario
  let reservaId: string
  let unidadeId: string
  const prisma = () => app.get(PrismaService)

  const alocar = (inicio: number, fim: number, ativa = true) =>
    prisma().$executeRaw`
      INSERT INTO alocacao_unidade (id, reserva_id, unidade_id, inicio, fim, ativa, liberada_em)
      VALUES (gen_random_uuid(), ${reservaId}::uuid, ${unidadeId}::uuid, ${dia(inicio)}::date,
        ${dia(fim)}::date, ${ativa}, ${ativa ? null : new Date()})`

  beforeAll(async () => {
    app = await criarApp()
  })
  afterAll(async () => {
    await app.close()
  })
  beforeEach(async () => {
    c = await criarCenario(app)
    const e = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 1 })
    unidadeId = e.unidadesCriadas[0]?.id ?? ''
    const [r] = await servicoDe(app).reservarOuFalhar([item(c.unitaria, 1, 10, 12)], {
      origemRef: 't',
    })
    reservaId = r?.id ?? ''
  })
  afterEach(async () => {
    await conferirConsistencia(app)
  })

  it('a mesma unidade não fica em duas alocações ativas que se cruzam', async () => {
    await alocar(9, 14)
    await expect(alocar(14, 20)).rejects.toThrow(/alocacao_unidade_sem_sobreposicao/)
    await expect(alocar(1, 9)).rejects.toThrow(/alocacao_unidade_sem_sobreposicao/)
  })

  it('alocações adjacentes cabem, e a inativa não conta', async () => {
    await alocar(9, 14)
    await alocar(15, 20)
    await alocar(1, 8)
    await alocar(10, 12, false)
    expect(await prisma().alocacaoUnidade.count()).toBe(4)
  })

  it('liberar a reserva libera as alocações dela', async () => {
    await alocar(9, 14)
    await servicoDe(app).liberar([reservaId], { motivo: 'Cancelado' })
    await alocar(9, 14)
    expect(await prisma().alocacaoUnidade.count({ where: { ativa: true } })).toBe(1)
  })

  it('CHECKs da reserva: quantidade, datas, condição e origem', async () => {
    const inserir = (campos: {
      qtd?: number
      inicio?: number
      condicao?: string
      origem?: string
    }) =>
      prisma().$executeRaw`
        INSERT INTO reserva (id, variante_id, qtd, condicao_minima, retirada, devolucao, inicio, fim, origem_ref)
        VALUES (gen_random_uuid(), ${c.unitaria}::uuid, ${campos.qtd ?? 1},
          ${campos.condicao ?? 'USADA'}::condicao, ${dia(10)}::date, ${dia(12)}::date,
          ${dia(campos.inicio ?? 9)}::date, ${dia(14)}::date, ${campos.origem ?? 'x'})`
    await expect(inserir({ qtd: 0 })).rejects.toThrow(/reserva_qtd/)
    await expect(inserir({ inicio: 11 })).rejects.toThrow(/reserva_datas/)
    await expect(inserir({ condicao: 'INSERVIVEL' })).rejects.toThrow(/reserva_condicao_minima/)
    await expect(inserir({ origem: '  ' })).rejects.toThrow(/reserva_origem_ref/)
    await expect(
      prisma().$executeRaw`UPDATE reserva SET ativa = false WHERE id = ${reservaId}::uuid`,
    ).rejects.toThrow(/reserva_liberada/)
  })
})
