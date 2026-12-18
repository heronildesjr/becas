import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { PrismaService } from '../src/prisma/prisma.service'
import {
  conferirConsistencia,
  criarCenario,
  criarLocal,
  darEntrada,
  mover,
  sessaoDe,
  type Cenario,
} from './almoxarifado-util'
import { criarApp } from './helpers'

interface UnidadeLinha {
  id: string
  codigo: string
  condicao: string
  status: string
  usos: number
  local: { id: string; caminho: string } | null
  reavaliacao: { pendente: boolean; limiar: number | null }
  variante: { rotulo: string }
}
interface Lista {
  data: UnidadeLinha[]
  meta: { total: number; page: number; pageSize: number }
}
interface MovimentoLinha {
  tipo: string
  em: string
  motivo: string | null
  fotos: { id: string; url: string }[]
  localPara: { caminho: string } | null
  lote: { id: string; numero: number } | null
}

describe('almoxarifado: consulta de unidades', () => {
  let app: NestExpressApplication
  let c: Cenario
  let admin: string
  let atendente: string
  const http = () => request(app.getHttpServer())
  const prisma = () => app.get(PrismaService)
  const listar = async (consulta = '') => {
    const res = await http()
      .get(`/api/almoxarifado/unidades${consulta}`)
      .set('Authorization', admin)
    expect(res.status).toBe(200)
    return res.body as Lista
  }

  beforeAll(async () => {
    app = await criarApp()
  })
  afterAll(async () => {
    await app.close()
  })
  beforeEach(async () => {
    c = await criarCenario(app)
    admin = await sessaoDe(app, 'ADMIN')
    atendente = await sessaoDe(app, 'ATENDENTE')
  })
  afterEach(async () => {
    await conferirConsistencia(app)
  })

  const saida = (unidades: string[], destino: 'SEPARADA' | 'EM_USO') =>
    mover(app, c.usuarioId, {
      tipo: 'SAIDA',
      unidades,
      saldos: [],
      parametros: { destino },
      motivo: null,
      fotoIds: [],
    })

  it('lista o acervo vivo, sem baixadas, e mostra baixadas com status=BAIXADA', async () => {
    const entrada = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 3 })
    const [primeira] = entrada.unidadesCriadas
    await mover(app, c.usuarioId, {
      tipo: 'BAIXA',
      unidades: [primeira?.id ?? ''],
      saldos: [],
      motivoBaixa: 'DESGASTE',
      motivo: null,
      fotoIds: [],
    })
    const padrao = await listar()
    expect(padrao.meta.total).toBe(2)
    expect(padrao.data.map((u) => u.status)).toEqual(['DISPONIVEL', 'DISPONIVEL'])
    const baixadas = await listar('?status=BAIXADA')
    expect(baixadas.data.map((u) => u.codigo)).toEqual([primeira?.codigo])
    expect(padrao.data[0]?.variante.rotulo).toBe('Beca tradicional M Preta')
    expect(padrao.data[0]?.local?.caminho).toBe('Sala A')
  })

  it('cada filtro e a combinação deles', async () => {
    await darEntrada(app, c, {
      varianteId: c.unitaria,
      localId: c.salaA,
      qtd: 2,
      condicao: 'USADA',
    })
    const novas = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaB, qtd: 2 })
    await saida([novas.unidadesCriadas[0]?.id ?? ''], 'SEPARADA')
    expect((await listar('?condicao=USADA')).meta.total).toBe(2)
    expect((await listar('?condicao=NOVA')).meta.total).toBe(2)
    expect((await listar('?status=SEPARADA')).meta.total).toBe(1)
    expect((await listar(`?localId=${c.salaA}`)).meta.total).toBe(2)
    expect((await listar(`?localId=${c.salaB}&condicao=NOVA`)).meta.total).toBe(2)
    expect((await listar(`?localId=${c.salaB}&condicao=USADA`)).meta.total).toBe(0)
    const variante = await prisma().variante.findUniqueOrThrow({
      where: { id: c.unitaria },
      select: { modeloId: true, tamanhoId: true, modelo: { select: { tipoPecaId: true } } },
    })
    expect((await listar(`?modeloId=${variante.modeloId}`)).meta.total).toBe(4)
    expect((await listar(`?tamanhoId=${variante.tamanhoId}`)).meta.total).toBe(4)
    expect((await listar(`?tipoPecaId=${variante.modelo.tipoPecaId}`)).meta.total).toBe(4)
    expect((await listar('?cor=preta')).meta.total).toBe(4)
    expect((await listar('?cor=azul')).meta.total).toBe(0)
    const lote = await prisma().loteEntrada.findFirstOrThrow({ orderBy: { numero: 'desc' } })
    expect((await listar(`?loteId=${lote.id}`)).meta.total).toBe(2)
  })

  it('localId inclui o que está dentro dos descendentes', async () => {
    const arara = await criarLocal(app, { nome: 'Arara A', paiId: c.salaA, tipo: 'ARARA' })
    await darEntrada(app, c, { varianteId: c.unitaria, localId: arara.id, qtd: 2 })
    await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 1 })
    expect((await listar(`?localId=${c.salaA}`)).meta.total).toBe(3)
    expect((await listar(`?localId=${arara.id}`)).meta.total).toBe(2)
  })

  it('busca por código, modelo e cor; codigos serve às etiquetas', async () => {
    const entrada = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 3 })
    const codigos = entrada.unidadesCriadas.map((u) => u.codigo)
    expect((await listar(`?q=${(codigos[1] ?? '').toLowerCase()}`)).meta.total).toBe(1)
    expect((await listar('?q=tradicional')).meta.total).toBe(3)
    expect((await listar('?q=preta')).meta.total).toBe(3)
    expect((await listar('?q=nada-assim')).meta.total).toBe(0)
    const dois = await listar(`?codigos=${(codigos[0] ?? '').toLowerCase()},${codigos[2] ?? ''}`)
    expect(dois.data.map((u) => u.codigo).sort()).toEqual([codigos[0], codigos[2]].sort())
  })

  it('ordenações e paginação', async () => {
    const entrada = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 3 })
    const ids = entrada.unidadesCriadas.map((u) => u.id)
    await saida([ids[0] ?? ''], 'EM_USO')
    const porCodigoDesc = await listar('?sort=codigo&order=desc')
    expect(porCodigoDesc.data.map((u) => u.codigo)).toEqual(
      entrada.unidadesCriadas
        .map((u) => u.codigo)
        .sort()
        .reverse(),
    )
    const porStatus = await listar('?sort=status&order=asc')
    expect(porStatus.data[0]?.status).toBe('DISPONIVEL')
    expect(porStatus.data[2]?.status).toBe('EM_USO')
    const pagina = await listar('?pageSize=2&page=2')
    expect(pagina.data).toHaveLength(1)
    expect(pagina.meta.total).toBe(3)
  })

  it('por-codigo aceita minúsculas e URL e dá 404 para código que não existe', async () => {
    const entrada = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 1 })
    const codigo = entrada.unidadesCriadas[0]?.codigo ?? ''
    const get = (texto: string) =>
      http()
        .get(`/api/almoxarifado/unidades/por-codigo/${encodeURIComponent(texto)}`)
        .set('Authorization', admin)
    expect((await get(codigo)).body).toMatchObject({ codigo })
    expect((await get(codigo.toLowerCase())).status).toBe(200)
    expect((await get(`https://becas.exemplo/u/${codigo}`)).body).toMatchObject({ codigo })
    const ausente = await get('ZZ9999')
    expect(ausente.status).toBe(404)
  })

  it('detalhe: custo e lote ficam de fora para o atendente', async () => {
    const entrada = await darEntrada(app, c, {
      varianteId: c.unitaria,
      localId: c.salaA,
      qtd: 1,
      custoUnit: 8500,
    })
    const id = entrada.unidadesCriadas[0]?.id ?? ''
    const comoAdmin = await http()
      .get(`/api/almoxarifado/unidades/${id}`)
      .set('Authorization', admin)
    expect(comoAdmin.status).toBe(200)
    expect(comoAdmin.body).toMatchObject({
      custo: 8500,
      lote: { numero: 1, tipo: 'COMPRA', data: '2026-01-10' },
      totalMovimentos: 1,
      totalFotos: 0,
      limiaresReavaliacao: [10, 25],
    })
    const comoAtendente = await http()
      .get(`/api/almoxarifado/unidades/${id}`)
      .set('Authorization', atendente)
    expect(comoAtendente.status).toBe(200)
    expect(comoAtendente.body).not.toHaveProperty('custo')
    expect(comoAtendente.body).not.toHaveProperty('lote')
    expect(
      (
        await http()
          .get(`/api/almoxarifado/unidades/019a0000-0000-7000-8000-000000000000`)
          .set('Authorization', admin)
      ).status,
    ).toBe(404)
  })

  it('linha do tempo paginada, do mais novo ao mais antigo, com fotos por URL assinada', async () => {
    const entrada = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 1 })
    const id = entrada.unidadesCriadas[0]?.id ?? ''
    const foto = await prisma().arquivo.create({
      data: {
        chave: 'movimentos/2026/01/teste.png',
        tipoMime: 'image/png',
        tamanhoBytes: 10,
        sha256: 'a'.repeat(64),
        criadoPorId: c.usuarioId,
      },
    })
    await mover(app, c.usuarioId, {
      tipo: 'MUDANCA_CONDICAO',
      unidades: [id],
      saldos: [],
      parametros: { condicaoPara: 'USADA' },
      motivo: 'Mancha na barra',
      fotoIds: [foto.id],
    })
    await mover(app, c.usuarioId, {
      tipo: 'TRANSFERENCIA_LOCAL',
      unidades: [id],
      saldos: [],
      parametros: { localParaId: c.salaB },
      motivo: null,
      fotoIds: [],
    })
    const res = await http()
      .get(`/api/almoxarifado/unidades/${id}/movimentos`)
      .set('Authorization', atendente)
    expect(res.status).toBe(200)
    const corpo = res.body as { data: MovimentoLinha[]; meta: { total: number } }
    expect(corpo.meta.total).toBe(3)
    expect(corpo.data.map((m) => m.tipo)).toEqual([
      'TRANSFERENCIA_LOCAL',
      'MUDANCA_CONDICAO',
      'ENTRADA_COMPRA',
    ])
    expect(corpo.data[0]?.localPara?.caminho).toBe('Sala B')
    // a entrada vem de um lote: o atendente não vê qual
    expect(corpo.data[2]?.lote).toBeNull()
    const doAdmin = await http()
      .get(`/api/almoxarifado/unidades/${id}/movimentos`)
      .set('Authorization', admin)
    const linhasAdmin = (doAdmin.body as { data: MovimentoLinha[] }).data
    expect(linhasAdmin[2]?.lote).not.toBeNull()
    expect(corpo.data[1]?.motivo).toBe('Mancha na barra')
    expect(corpo.data[1]?.fotos[0]?.url).toMatch(
      new RegExp(`^/api/arquivos/${foto.id}/conteudo\\?exp=\\d+&sig=[0-9a-f]{64}$`),
    )
    const pagina = await http()
      .get(`/api/almoxarifado/unidades/${id}/movimentos?pageSize=1&page=2`)
      .set('Authorization', admin)
    expect((pagina.body as { data: MovimentoLinha[] }).data[0]?.tipo).toBe('MUDANCA_CONDICAO')
    const soFotos = await http()
      .get(`/api/almoxarifado/unidades/${id}/movimentos?comFotos=true`)
      .set('Authorization', admin)
    expect((soFotos.body as { meta: { total: number } }).meta.total).toBe(1)
    const detalhe = await http().get(`/api/almoxarifado/unidades/${id}`).set('Authorization', admin)
    expect(detalhe.body).toMatchObject({ totalMovimentos: 3, totalFotos: 1 })
    expect(
      (
        await http()
          .get(`/api/almoxarifado/unidades/019a0000-0000-7000-8000-000000000000/movimentos`)
          .set('Authorization', admin)
      ).status,
    ).toBe(404)
  })

  it('o livro geral é de ADMIN e ALMOXARIFE e filtra por tipo, operação e variante', async () => {
    await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 2 })
    await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 5 })
    const todos = await http().get('/api/almoxarifado/movimentos').set('Authorization', admin)
    expect((todos.body as { meta: { total: number } }).meta.total).toBe(3)
    const doTipo = await http()
      .get(`/api/almoxarifado/movimentos?varianteId=${c.quantidade}&tipo=ENTRADA_COMPRA`)
      .set('Authorization', admin)
    expect((doTipo.body as { data: unknown[] }).data).toHaveLength(1)
    expect(
      (await http().get('/api/almoxarifado/movimentos').set('Authorization', atendente)).status,
    ).toBe(403)
  })
})
