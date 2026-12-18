import type { NestExpressApplication } from '@nestjs/platform-express'
import { hojeNoFuso } from '@becas/shared'
import request from 'supertest'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { PrismaService } from '../src/prisma/prisma.service'
import { conferirConsistencia, darEntrada, mover } from './almoxarifado-util'
import { criarVariante, sessaoDe } from './catalogo-util'
import { criarApp } from './helpers'
import {
  abrirContagem,
  codigoDe,
  criarCenarioInventario,
  rotasDeContagem,
  type CenarioInventario,
} from './estoque-util'

const BOM = '﻿'
const FORMULA = '=HYPERLINK("http://exemplo.local","clique")'

/** Texto do CSV em linhas (sem o BOM e sem a última quebra). */
function linhasDe(texto: string): string[] {
  expect(texto.startsWith(BOM)).toBe(true)
  expect(texto.endsWith('\r\n')).toBe(true)
  // toda quebra é CRLF: nenhum LF sozinho
  expect(texto.replaceAll('\r\n', '').includes('\n')).toBe(false)
  return texto.slice(1, -2).split('\r\n')
}

describe('estoque: exportação csv', () => {
  let app: NestExpressApplication
  let c: CenarioInventario
  let admin: string
  let atendente: string
  let formula: string
  const prisma = () => app.get(PrismaService)
  const baixar = (url: string, sessao: string, query: Record<string, string> = {}) =>
    request(app.getHttpServer())
      .get(url)
      .query(query)
      .set('Authorization', sessao)
      .buffer(true)
      .parse((res, pronto) => {
        let texto = ''
        res.setEncoding('utf8')
        res.on('data', (parte: string) => {
          texto += parte
        })
        res.on('end', () => pronto(null, texto))
      })

  beforeAll(async () => {
    app = await criarApp()
  })
  afterAll(async () => {
    await app.close()
  })
  beforeEach(async () => {
    admin = await sessaoDe(app, 'ADMIN')
    atendente = await sessaoDe(app, 'ATENDENTE')
    c = await criarCenarioInventario(app)
    const modelo = await prisma().variante.findUniqueOrThrow({
      where: { id: c.becaM },
      select: { modeloId: true, tamanhoId: true },
    })
    formula = (await criarVariante(app, { ...modelo, cor: FORMULA })).id
    await darEntrada(
      app,
      { usuarioId: c.usuarioId },
      { varianteId: formula, localId: c.deposito, qtd: 1, custoUnit: 12345 },
    )
  })
  afterEach(async () => {
    await conferirConsistencia(app)
  })

  it('unidades: cabeçalhos HTTP, BOM, ponto e vírgula, CRLF, custo e lote para A e M', async () => {
    const res = await baixar('/api/almoxarifado/unidades/exportar', admin)
    expect(res.status).toBe(200)
    expect(res.headers['content-type']).toBe('text/csv; charset=utf-8')
    expect(res.headers['content-disposition']).toBe(
      `attachment; filename="unidades-${hojeNoFuso()}.csv"`,
    )
    expect(res.headers['cache-control']).toBe('no-store')
    const linhas = linhasDe(res.body as string)
    expect(linhas[0]).toBe(
      'Código;Tipo de peça;Modelo;Tamanho;Cor;Condição;Status;Local;Usos;Adquirida em;Custo (R$);Lote',
    )
    // 4 becas, 1 capelo e a beca da cor com fórmula
    expect(linhas).toHaveLength(1 + 6)
    const daFormula = linhas.find((l) => l.includes('HYPERLINK'))
    // texto que começa com "=" ganha apóstrofo; as aspas internas são dobradas
    expect(daFormula).toContain(';"\'=HYPERLINK(""http://exemplo.local"",""clique"")";')
    // centavos com vírgula, data dd/mm/aaaa, número sem apóstrofo
    expect(daFormula).toMatch(/;Nova;Disponível;Depósito;0;10\/01\/2026;123,45;\d+$/)
  })

  it('unidades: o atendente não recebe as colunas de custo e lote; filtros valem', async () => {
    const res = await baixar('/api/almoxarifado/unidades/exportar', atendente, {
      tipoPecaId: c.tipoCapelo,
    })
    expect(res.status).toBe(200)
    const linhas = linhasDe(res.body as string)
    expect(linhas[0]).toBe(
      'Código;Tipo de peça;Modelo;Tamanho;Cor;Condição;Status;Local;Usos;Adquirida em',
    )
    expect(linhas).toHaveLength(2)
    expect(linhas[1]).toContain(
      ';Capelo;Capelo clássico;M;Preto;Nova;Disponível;Sala do acervo > Arara A;0;',
    )
    const naoBaixadas = await baixar('/api/almoxarifado/unidades/exportar', atendente, {
      status: 'BAIXADA',
    })
    expect(linhasDe(naoBaixadas.body as string)).toHaveLength(1)
    expect(
      (await baixar('/api/almoxarifado/unidades/exportar', admin, { status: 'X' })).status,
    ).toBe(400)
  })

  it('saldos: uma linha por variante, por condição e fora do almoxarifado', async () => {
    await mover(app, c.usuarioId, {
      tipo: 'SAIDA',
      unidades: [],
      saldos: [
        {
          varianteId: c.faixaAzul,
          condicao: 'NOVA',
          statusDe: 'DISPONIVEL',
          localDeId: c.araraA,
          qtd: 3,
        },
      ],
      parametros: { destino: 'EM_USO' },
      motivo: null,
      fotoIds: [],
    })
    const res = await baixar('/api/almoxarifado/saldos/exportar', atendente, { comSaldo: 'true' })
    expect(res.status).toBe(200)
    expect(res.headers['content-disposition']).toBe(
      `attachment; filename="saldos-${hojeNoFuso()}.csv"`,
    )
    const linhas = linhasDe(res.body as string)
    expect(linhas).toEqual([
      'Tipo de peça;Modelo;Tamanho;Cor;Em estoque;Nova;Seminova;Usada;Desgastada;Inservível;Em uso;Em higienização;Em manutenção;Qtd. de locais',
      'Faixa;Faixa de cetim;M;Azul;12;7;0;5;0;0;3;0;0;2',
    ])
  })

  describe('relatório de divergências da contagem', () => {
    it('cega aberta é 409; aprovada usa a situação e o texto gravados; divergência sem apóstrofo', async () => {
      const [emUso, faltante] = c.becasA
      if (emUso === undefined || faltante === undefined) throw new Error('cenário')
      await mover(app, c.usuarioId, {
        tipo: 'SAIDA',
        unidades: [emUso],
        saldos: [],
        parametros: { destino: 'EM_USO' },
        motivo: null,
        fotoIds: [],
      })
      const rotas = rotasDeContagem(app)
      const url = (id: string) => `/api/estoque/contagens/${id}/relatorio.csv`
      const cega = await abrirContagem(rotas, admin, { localId: c.araraA, tipoPecaId: c.tipoBeca })
      const bloqueado = await request(app.getHttpServer())
        .get(url(cega.id))
        .set('Authorization', admin)
      expect(bloqueado.status).toBe(409)
      expect((bloqueado.body as { details: { path: string }[] }).details[0]?.path).toBe('status')

      await rotas.ler(admin, cega.id, c.araraA, [await codigoDe(app, emUso)])
      await rotas.encerrar(admin, cega.id)
      // em revisão: classificação de agora
      const revisao = linhasDe((await baixar(url(cega.id), admin)).body as string)
      expect(revisao[0]).toBe(
        'Situação;Código;Tipo de peça;Modelo;Tamanho;Cor;Condição;Local no sistema;Local contado;Qtd no sistema;Qtd contada;Divergência;Observação;Contado por;Contado em',
      )
      expect(revisao.slice(1).map((l) => l.split(';')[0])).toEqual(['Falta', 'Falta', 'Pendência'])

      expect((await rotas.aprovar(admin, cega.id)).status).toBe(200)
      // a peça volta depois da aprovação: o relatório continua com o que foi gravado
      await mover(app, c.usuarioId, {
        tipo: 'RETORNO',
        unidades: [emUso],
        saldos: [],
        parametros: { destino: 'DISPONIVEL', localParaId: c.araraA },
        motivo: null,
        fotoIds: [],
      })
      const res = await baixar(url(cega.id), admin)
      expect(res.status).toBe(200)
      expect(res.headers['content-disposition']).toBe(
        `attachment; filename="contagem-${cega.numero}-divergencias-${hojeNoFuso()}.csv"`,
      )
      const linhas = linhasDe(res.body as string)
      const codigoFaltante = await codigoDe(app, faltante)
      const falta = linhas.find((l) => l.includes(codigoFaltante))
      expect(falta).toMatch(
        /^Falta;B\d+;Beca;Beca tradicional;M;Preto;Nova;Sala do acervo > Arara A;;1;0;-1;;/,
      )
      expect(falta).not.toContain("'-1")
      const pendencia = linhas.find((l) => l.startsWith('Pendência;'))
      expect(pendencia).toContain(
        ';Está como Em uso no sistema: registre o retorno pela Movimentação;',
      )
    })

    it('contagem que não existe é 404', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/estoque/contagens/018f0000-0000-7000-8000-000000000001/relatorio.csv')
        .set('Authorization', admin)
      expect(res.status).toBe(404)
    })
  })
})
