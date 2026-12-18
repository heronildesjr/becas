import type { NestExpressApplication } from '@nestjs/platform-express'
import { MODELO_CSV } from '@becas/shared'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { AlmoxarifadoService } from '../src/almoxarifado/almoxarifado.service'
import { FornecedoresService } from '../src/almoxarifado/fornecedores.service'
import { LocaisService } from '../src/almoxarifado/locais.service'
import { LotesService } from '../src/almoxarifado/lotes.service'
import { semearAlmoxarifado } from '../src/almoxarifado/semear-almoxarifado'
import { ArquivosService } from '../src/arquivos/arquivos.service'
import { semearCatalogo } from '../src/catalogo/semear-catalogo'
import { PrismaService } from '../src/prisma/prisma.service'
import { sessaoDe } from './catalogo-util'
import { criarApp, criarUsuario } from './helpers'

interface Previa {
  totalLinhas: number
  validas: number
  invalidas: number
  problemasGerais: string[]
  linhas: { numero: number; erros: { coluna: string; mensagem: string }[] }[]
}

describe('modelo de CSV x catálogo e almoxarifado de exemplo', () => {
  let app: NestExpressApplication
  beforeAll(async () => {
    app = await criarApp()
  })
  afterAll(async () => {
    await app.close()
  })

  it('a prévia do MODELO_CSV não aponta nenhum problema', async () => {
    const prisma = app.get(PrismaService)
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
    const token = await sessaoDe(app, 'ADMIN')
    const res = await request(app.getHttpServer())
      .post('/api/almoxarifado/lotes/importacao/previa?tipo=LEGADO&data=2026-01-10')
      .set('Authorization', token)
      .set('Content-Type', 'text/csv')
      .send(MODELO_CSV)
    expect(res.status).toBe(200)
    const previa = res.body as Previa
    expect(previa.problemasGerais).toEqual([])
    expect(previa.linhas.flatMap((l) => l.erros)).toEqual([])
    expect(previa.totalLinhas).toBe(3)
    expect(previa.validas).toBe(3)
    expect(previa.invalidas).toBe(0)
  })
})
