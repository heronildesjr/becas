import type { NestExpressApplication } from '@nestjs/platform-express'
import { alertaMinimoSchema, type AlertaMinimo, type Paginado } from '@becas/shared'
import request from 'supertest'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { PrismaService } from '../src/prisma/prisma.service'
import { conferirConsistencia, criarLocal, darEntrada, mover } from './almoxarifado-util'
import { criarGrade, criarModelo, criarTipo, criarVariante, sessaoDe } from './catalogo-util'
import { criarApp, criarUsuario } from './helpers'

describe('estoque: alertas de estoque mínimo', () => {
  let app: NestExpressApplication
  let admin: string
  let almoxarife: string
  let ids: {
    becaP: string
    becaM: string
    becaAzul: string
    faixaAzul: string
    faixaVerde: string
    faixaInativa: string
    becaMinimoZero: string
    tipoBeca: string
    tipoFaixa: string
  }
  const prisma = () => app.get(PrismaService)
  const listar = (sessao: string, query: Record<string, string> = {}) =>
    request(app.getHttpServer())
      .get('/api/estoque/alertas')
      .query(query)
      .set('Authorization', sessao)

  beforeAll(async () => {
    app = await criarApp()
  })
  afterAll(async () => {
    await app.close()
  })
  afterEach(async () => {
    await conferirConsistencia(app)
  })

  /**
   * Beca (mínima de locação USADA) e Faixa (mínima SEMINOVA). Mínimos e aptas no acervo:
   * - Beca P: mínimo 3; aptas 2 no acervo (1 nova disponível, 1 usada em uso), 1 agora. A desgastada
   *   e a em manutenção não contam: ABAIXO, falta 1.
   * - Beca M: mínimo 2, nenhuma peça: ZERADO, falta 2.
   * - Beca P Azul: mínimo nulo, sem peça: sem alerta.
   * - Beca P Branca: mínimo 0: nunca alerta.
   * - Faixa Azul: mínimo 5; 4 seminovas (aptas) e 10 usadas (abaixo da mínima do tipo): ABAIXO, falta 1.
   * - Faixa Verde: mínimo 3 e 3 novas: OK, sem alerta.
   * - Faixa Cinza: mínimo 9 e variante inativa: fora.
   */
  beforeEach(async () => {
    admin = await sessaoDe(app, 'ADMIN')
    almoxarife = await sessaoDe(app, 'ALMOXARIFE')
    const { usuario } = await criarUsuario(app, { email: 'alertas@exemplo.local', nome: 'Alertas' })
    const u = { usuarioId: usuario.id }
    const local = (await criarLocal(app, { nome: 'Arara A' })).id
    const grade = await criarGrade(app, { tamanhos: ['P', 'M'] })
    const [p, m] = grade.tamanhos
    if (p === undefined || m === undefined) throw new Error('grade')
    const tipoBeca = (await criarTipo(app, { gradeId: grade.id, nome: 'Beca' })).id
    const tipoFaixa = (
      await criarTipo(app, {
        gradeId: grade.id,
        nome: 'Faixa',
        rastreio: 'QUANTIDADE',
        condicaoMinLocacao: 'SEMINOVA',
      })
    ).id
    const mBeca = await criarModelo(app, { tipoPecaId: tipoBeca, nome: 'Beca tradicional' })
    const mFaixa = await criarModelo(app, { tipoPecaId: tipoFaixa, nome: 'Faixa de cetim' })
    const variante = async (modeloId: string, tamanhoId: string, cor: string) =>
      (await criarVariante(app, { modeloId, tamanhoId, cor })).id
    ids = {
      becaP: await variante(mBeca.id, p.id, 'Preto'),
      becaM: await variante(mBeca.id, m.id, 'Preto'),
      becaAzul: await variante(mBeca.id, p.id, 'Azul'),
      becaMinimoZero: await variante(mBeca.id, p.id, 'Branco'),
      faixaAzul: await variante(mFaixa.id, p.id, 'Azul'),
      faixaVerde: await variante(mFaixa.id, p.id, 'Verde'),
      faixaInativa: await variante(mFaixa.id, p.id, 'Cinza'),
      tipoBeca,
      tipoFaixa,
    }
    const minimos: [string, number][] = [
      [ids.becaP, 3],
      [ids.becaM, 2],
      [ids.becaMinimoZero, 0],
      [ids.faixaAzul, 5],
      [ids.faixaVerde, 3],
      [ids.faixaInativa, 9],
    ]
    for (const [id, estoqueMinimo] of minimos) {
      await prisma().variante.update({ where: { id }, data: { estoqueMinimo } })
    }
    await prisma().variante.update({ where: { id: ids.faixaInativa }, data: { ativo: false } })

    const unidades = async (condicao: 'NOVA' | 'USADA' | 'DESGASTADA', qtd: number) =>
      (
        await darEntrada(app, u, {
          varianteId: ids.becaP,
          localId: local,
          qtd,
          condicao,
          tipo: 'ENTRADA_LEGADO',
        })
      ).unidadesCriadas.map((x) => x.id)
    const [disponivel, manutencao] = await unidades('NOVA', 2)
    const [emUso] = await unidades('USADA', 1)
    await unidades('DESGASTADA', 1)
    if (disponivel === undefined || manutencao === undefined || emUso === undefined) {
      throw new Error('cenário')
    }
    await mover(app, usuario.id, {
      tipo: 'SAIDA',
      unidades: [emUso],
      saldos: [],
      parametros: { destino: 'EM_USO' },
      motivo: null,
      fotoIds: [],
    })
    await mover(app, usuario.id, {
      tipo: 'ENVIO_MANUTENCAO',
      unidades: [manutencao],
      saldos: [],
      parametros: {},
      motivo: 'Zíper quebrado',
      fotoIds: [],
    })
    await darEntrada(app, u, {
      varianteId: ids.faixaAzul,
      localId: local,
      qtd: 4,
      condicao: 'SEMINOVA',
      tipo: 'ENTRADA_LEGADO',
    })
    await darEntrada(app, u, {
      varianteId: ids.faixaAzul,
      localId: local,
      qtd: 10,
      condicao: 'USADA',
      tipo: 'ENTRADA_LEGADO',
    })
    await darEntrada(app, u, { varianteId: ids.faixaVerde, localId: local, qtd: 3 })
  })

  it('lista só as variantes abaixo do mínimo, com aptas nos dois recortes', async () => {
    const res = await listar(almoxarife)
    expect(res.status, JSON.stringify(res.body)).toBe(200)
    const corpo = res.body as Paginado<AlertaMinimo>
    expect(corpo.meta.total).toBe(3)
    for (const alerta of corpo.data) expect(alertaMinimoSchema.safeParse(alerta).success).toBe(true)
    const resumo = corpo.data.map((a) => ({
      id: a.variante.id,
      minimo: a.minimo,
      aptasAcervo: a.aptasAcervo,
      aptasAgora: a.aptasAgora,
      falta: a.falta,
      situacao: a.situacao,
    }))
    // zeradas primeiro, depois a maior falta e o rótulo
    expect(resumo).toEqual([
      { id: ids.becaM, minimo: 2, aptasAcervo: 0, aptasAgora: 0, falta: 2, situacao: 'ZERADO' },
      { id: ids.becaP, minimo: 3, aptasAcervo: 2, aptasAgora: 1, falta: 1, situacao: 'ABAIXO' },
      { id: ids.faixaAzul, minimo: 5, aptasAcervo: 4, aptasAgora: 4, falta: 1, situacao: 'ABAIXO' },
    ])
    expect(corpo.data[0]?.variante.rotulo).toBe('Beca tradicional M Preto')
  })

  it('filtra por tipo e por busca, e pagina', async () => {
    const porTipo = (await listar(admin, { tipoPecaId: ids.tipoFaixa }))
      .body as Paginado<AlertaMinimo>
    expect(porTipo.data.map((a) => a.variante.id)).toEqual([ids.faixaAzul])
    const busca = (await listar(admin, { q: 'beca' })).body as Paginado<AlertaMinimo>
    expect(busca.data.map((a) => a.variante.id)).toEqual([ids.becaM, ids.becaP])
    const pagina = (await listar(admin, { pageSize: '1', page: '2' }))
      .body as Paginado<AlertaMinimo>
    expect(pagina.data.map((a) => a.variante.id)).toEqual([ids.becaP])
    expect(pagina.meta).toEqual({ page: 2, pageSize: 1, total: 3, totalPages: 3 })
  })

  it('a peça que volta da manutenção e o mínimo zerado tiram o alerta', async () => {
    const manutencao = await prisma().unidade.findFirstOrThrow({
      where: { varianteId: ids.becaP, status: 'MANUTENCAO' },
    })
    const local = await prisma().local.findFirstOrThrow()
    const usuario = await prisma().usuario.findFirstOrThrow({ where: { nome: 'Alertas' } })
    await mover(app, usuario.id, {
      tipo: 'RETORNO_MANUTENCAO',
      unidades: [manutencao.id],
      saldos: [],
      parametros: { localParaId: local.id },
      motivo: 'Consertada',
      fotoIds: [],
    })
    await prisma().variante.update({ where: { id: ids.becaM }, data: { estoqueMinimo: null } })
    const corpo = (await listar(admin)).body as Paginado<AlertaMinimo>
    expect(corpo.data.map((a) => a.variante.id)).toEqual([ids.faixaAzul])
  })

  it('ATENDENTE recebe 403 antes da validação; query inválida é 400', async () => {
    const atendente = await sessaoDe(app, 'ATENDENTE')
    expect((await listar(atendente)).status).toBe(403)
    expect((await listar(atendente, { tipoPecaId: 'x' })).status).toBe(403)
    expect((await listar(admin, { tipoPecaId: 'x' })).status).toBe(400)
  })
})
