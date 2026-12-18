import type { NestExpressApplication } from '@nestjs/platform-express'
import { montaveisRespostaSchema } from '@becas/shared'
import request from 'supertest'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { PrismaService } from '../src/prisma/prisma.service'
import {
  conferirConsistencia,
  criarCenario,
  darEntrada,
  sessaoDe,
  type Cenario,
} from './almoxarifado-util'
import { criarKit } from './catalogo-util'
import { dia, item, servicoDe } from './disponibilidade-util'
import { criarApp } from './helpers'

// Kit de uma beca (mínima USADA) e um capelo (por quantidade). Conta à mão:
// 3 becas e 5 capelos. Reserva de 2 becas com retirada em D20 bloqueia D19..D22; reserva de
// 4 capelos em D21 bloqueia D20..D23. No dia D21: becas 3 − 2 = 1, capelos 5 − 4 = 1, kits 1.
// No dia D30: nada reservado, kits = min(3, 5) = 3.

describe('montáveis: recorte disponível em uma data', () => {
  let app: NestExpressApplication
  let c: Cenario
  let token: string
  const http = () => request(app.getHttpServer())
  const montaveis = (query: Record<string, string>) =>
    http().get('/api/estoque/montaveis').query(query).set('Authorization', token)

  beforeAll(async () => {
    app = await criarApp()
  })
  afterAll(async () => {
    await app.close()
  })
  beforeEach(async () => {
    c = await criarCenario(app)
    token = await sessaoDe(app, 'ATENDENTE')
    const prisma = app.get(PrismaService)
    const tipos = await prisma.variante.findMany({
      where: { id: { in: [c.unitaria, c.quantidade] } },
      select: { id: true, modelo: { select: { tipoPecaId: true } } },
    })
    const tipoDe = (id: string) => tipos.find((t) => t.id === id)?.modelo.tipoPecaId ?? ''
    await criarKit(app, {
      itens: [
        { tipoPecaId: tipoDe(c.unitaria) },
        { tipoPecaId: tipoDe(c.quantidade), corFixa: 'Preto' },
      ],
    })
    await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 3 })
    await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 5 })
    await servicoDe(app).reservarOuFalhar(
      [item(c.unitaria, 2, 20, 20), item(c.quantidade, 4, 21, 21)],
      {
        origemRef: 't',
      },
    )
  })
  afterEach(async () => {
    await conferirConsistencia(app)
  })

  it('desconta as reservas que bloqueiam o dia', async () => {
    const res = await montaveis({ data: dia(21) })
    expect(res.status).toBe(200)
    const [kit] = montaveisRespostaSchema.parse(res.body).data
    const recortes = kit?.cores[0]?.recortes
    expect(recortes?.ACERVO.total).toBe(3)
    expect(recortes?.DATA?.total).toBe(1)
    expect(recortes?.DATA?.itens.map((i) => i.aptas)).toEqual([1, 1])
  })

  it('num dia sem reserva o recorte é o acervo apto; sem data, não há recorte', async () => {
    const comData = montaveisRespostaSchema.parse((await montaveis({ data: dia(30) })).body)
    expect(comData.data[0]?.cores[0]?.recortes.DATA?.total).toBe(3)
    const semData = montaveisRespostaSchema.parse((await montaveis({})).body)
    expect(semData.data[0]?.cores[0]?.recortes.DATA).toBeUndefined()
  })

  it('valida a data', async () => {
    expect((await montaveis({ data: dia(-1) })).status).toBe(400)
    expect((await montaveis({ data: '2027-02-30' })).status).toBe(400)
  })
})
