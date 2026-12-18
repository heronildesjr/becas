import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { PrismaService } from '../src/prisma/prisma.service'
import { criarGrade, criarModelo, criarTipo, criarVariante, sessaoDe } from './catalogo-util'
import { criarApp } from './helpers'

interface VarianteResposta {
  id: string
  cor: string
  ativo: boolean
  modelo: { id: string; nome: string; ativo: boolean }
  tipoPeca: { id: string; nome: string }
  tamanho: { id: string; rotulo: string; ordem: number }
}
interface ListaResposta {
  data: VarianteResposta[]
  meta: { total: number }
}
interface ErroResposta {
  code: string
  message: string
  details?: { path: string; message: string }[]
}
interface PreviaResposta {
  novas: number
  existentes: number
  combinacoes: { tamanhoId: string; cor: string; existe: boolean }[]
}

describe('catálogo: variantes', () => {
  let app: NestExpressApplication
  let admin: string
  const http = () => request(app.getHttpServer())

  beforeAll(async () => {
    app = await criarApp()
  })
  afterAll(async () => {
    await app.close()
  })
  beforeEach(async () => {
    admin = await sessaoDe(app, 'ADMIN')
  })

  const lote = (corpo: object) =>
    http().post('/api/catalogo/variantes/lote').set('Authorization', admin).send(corpo)
  const previa = (corpo: object) =>
    http().post('/api/catalogo/variantes/lote/previa').set('Authorization', admin).send(corpo)

  async function base() {
    const grade = await criarGrade(app, { tamanhos: ['P', 'M', 'G'] })
    const tipo = await criarTipo(app, { gradeId: grade.id })
    const modelo = await criarModelo(app, { tipoPecaId: tipo.id, nome: 'Tradicional' })
    return { grade, tipo, modelo, ids: grade.tamanhos.map((t) => t.id) }
  }
  const total = () => app.get(PrismaService).variante.count()

  it('o lote cria tamanhos x cores; repetir dá criadas 0', async () => {
    const { modelo, ids } = await base()
    const corpo = { modeloId: modelo.id, tamanhoIds: ids, cores: ['Preto', 'Azul royal'] }
    const primeira = await lote(corpo)
    expect(primeira.status).toBe(201)
    expect(primeira.body).toEqual({ criadas: 6, existentes: 0 })
    expect(await total()).toBe(6)

    const segunda = await lote(corpo)
    expect(segunda.status).toBe(201)
    expect(segunda.body).toEqual({ criadas: 0, existentes: 6 })
    expect(await total()).toBe(6)
  })

  it('cores com caixa, acento e espaços diferentes não duplicam', async () => {
    const { modelo, ids } = await base()
    const tamanhoIds = ids.slice(0, 1)
    await lote({ modeloId: modelo.id, tamanhoIds, cores: ['Azul royal'] })
    const res = await lote({ modeloId: modelo.id, tamanhoIds, cores: ['  AZUL   ROYAL '] })
    expect(res.body).toEqual({ criadas: 0, existentes: 1 })
    const [unica] = await app.get(PrismaService).variante.findMany()
    expect(unica?.cor).toBe('Azul royal')
    expect(await total()).toBe(1)
  })

  it('a prévia marca o que existe e não grava', async () => {
    const { modelo, ids } = await base()
    const [p, m] = ids
    if (!p || !m) throw new Error('fixture')
    await lote({ modeloId: modelo.id, tamanhoIds: [p], cores: ['Preto'] })

    const res = await previa({ modeloId: modelo.id, tamanhoIds: [p, m], cores: ['preto', 'Azul'] })
    expect(res.status).toBe(200)
    const corpo = res.body as PreviaResposta
    expect(corpo.novas).toBe(3)
    expect(corpo.existentes).toBe(1)
    expect(corpo.combinacoes).toContainEqual({ tamanhoId: p, cor: 'preto', existe: true })
    expect(corpo.combinacoes).toContainEqual({ tamanhoId: m, cor: 'Azul', existe: false })
    expect(await total()).toBe(1)
  })

  it('dois lotes simultâneos iguais terminam com o conjunto exato, sem duplicata', async () => {
    const { modelo, ids } = await base()
    const corpo = { modeloId: modelo.id, tamanhoIds: ids, cores: ['Preto', 'Branco'] }
    const respostas = await Promise.all([lote(corpo), lote(corpo)])
    for (const r of respostas) expect([201, 409]).toContain(r.status)
    expect(respostas.some((r) => r.status === 201)).toBe(true)
    expect(await total()).toBe(6)
    const chaves = await app.get(PrismaService).variante.findMany({
      select: { tamanhoId: true, corChave: true },
    })
    expect(new Set(chaves.map((c) => `${c.tamanhoId}|${c.corChave}`)).size).toBe(6)
  })

  it('modelo inativo ou tipo inativo dá 409', async () => {
    const { modelo, tipo, ids } = await base()
    const corpo = { modeloId: modelo.id, tamanhoIds: ids, cores: ['Preto'] }
    await app.get(PrismaService).modelo.update({ where: { id: modelo.id }, data: { ativo: false } })
    expect((await lote(corpo)).status).toBe(409)
    await app.get(PrismaService).modelo.update({ where: { id: modelo.id }, data: { ativo: true } })
    await app.get(PrismaService).tipoPeca.update({ where: { id: tipo.id }, data: { ativo: false } })
    expect((await lote(corpo)).status).toBe(409)
    expect(await total()).toBe(0)
  })

  it('modelo inexistente dá 400 em modeloId', async () => {
    const { ids } = await base()
    const res = await lote({
      modeloId: '0198a000-0000-7000-8000-000000000000',
      tamanhoIds: ids,
      cores: ['Preto'],
    })
    expect(res.status).toBe(400)
    expect((res.body as ErroResposta).details?.[0]?.path).toBe('modeloId')
  })

  it('o limite de 200 variantes por lote dá 400', async () => {
    const grade = await criarGrade(app, {
      tamanhos: Array.from({ length: 11 }, (_, i) => `T${i}`),
    })
    const tipo = await criarTipo(app, { gradeId: grade.id })
    const modelo = await criarModelo(app, { tipoPecaId: tipo.id })
    const cores = Array.from({ length: 20 }, (_, i) => `Cor ${i}`)
    const res = await lote({
      modeloId: modelo.id,
      tamanhoIds: grade.tamanhos.map((t) => t.id),
      cores,
    })
    expect(res.status).toBe(400)
    expect((res.body as ErroResposta).details?.[0]?.message).toContain('200')
    expect(await total()).toBe(0)
  })

  it('renomear a cor para uma existente dá 409 em cor', async () => {
    const { modelo, ids } = await base()
    const tamanhoId = ids[0] ?? ''
    await criarVariante(app, { modeloId: modelo.id, tamanhoId, cor: 'Preto' })
    const azul = await criarVariante(app, { modeloId: modelo.id, tamanhoId, cor: 'Azul' })
    const conflito = await http()
      .patch(`/api/catalogo/variantes/${azul.id}`)
      .set('Authorization', admin)
      .send({ cor: 'PRETO' })
    expect(conflito.status).toBe(409)
    expect((conflito.body as ErroResposta).details?.[0]?.path).toBe('cor')

    const ok = await http()
      .patch(`/api/catalogo/variantes/${azul.id}`)
      .set('Authorization', admin)
      .send({ cor: 'Azul marinho', ativo: false })
    expect(ok.status).toBe(200)
    expect(ok.body).toMatchObject({ cor: 'Azul marinho', ativo: false })
    const inexistente = await http()
      .patch('/api/catalogo/variantes/0198a000-0000-7000-8000-000000000000')
      .set('Authorization', admin)
      .send({ ativo: true })
    expect(inexistente.status).toBe(404)
  })

  it('lista com filtros por tipo, modelo e tamanho e ordenação padrão', async () => {
    const grade = await criarGrade(app, { tamanhos: ['P', 'M', 'G'] })
    const beca = await criarTipo(app, { gradeId: grade.id, nome: 'Beca' })
    const capelo = await criarTipo(app, { gradeId: grade.id, nome: 'Capelo' })
    const mBeca = await criarModelo(app, { tipoPecaId: beca.id, nome: 'Beca de cetim' })
    const mCapelo = await criarModelo(app, { tipoPecaId: capelo.id, nome: 'Capelo clássico' })
    const [p, m, g] = grade.tamanhos.map((t) => t.id)
    if (!p || !m || !g) throw new Error('fixture')
    // criadas fora de ordem de propósito
    await criarVariante(app, { modeloId: mBeca.id, tamanhoId: g, cor: 'Preto' })
    await criarVariante(app, { modeloId: mBeca.id, tamanhoId: p, cor: 'Preto' })
    await criarVariante(app, { modeloId: mBeca.id, tamanhoId: p, cor: 'Azul' })
    await criarVariante(app, { modeloId: mCapelo.id, tamanhoId: m, cor: 'Preto' })

    const lista = async (qs: string) =>
      (await http().get(`/api/catalogo/variantes${qs}`).set('Authorization', admin))
        .body as ListaResposta
    const rotulo = (v: VarianteResposta) => `${v.modelo.nome}|${v.tamanho.rotulo}|${v.cor}`

    expect((await lista('')).data.map(rotulo)).toEqual([
      'Beca de cetim|P|Azul',
      'Beca de cetim|P|Preto',
      'Beca de cetim|G|Preto',
      'Capelo clássico|M|Preto',
    ])
    expect((await lista(`?tipoPecaId=${capelo.id}`)).data).toHaveLength(1)
    expect((await lista(`?modeloId=${mBeca.id}`)).data).toHaveLength(3)
    expect((await lista(`?tamanhoId=${p}`)).data).toHaveLength(2)
    expect((await lista('?q=CLASSICO')).data).toHaveLength(1)
    expect((await lista('?q=azul')).data).toHaveLength(1)
    expect((await lista('?sort=cor')).data.map((v) => v.cor)).toEqual([
      'Azul',
      'Preto',
      'Preto',
      'Preto',
    ])
    expect((await lista('?pageSize=2&page=2')).data).toHaveLength(2)
    expect((await lista('?pageSize=2&page=2')).meta.total).toBe(4)
    expect(
      (await http().get('/api/catalogo/variantes?sort=x').set('Authorization', admin)).status,
    ).toBe(400)
  })

  describe('estoque mínimo (RA-07)', () => {
    async function variante() {
      const { modelo, ids } = await base()
      return criarVariante(app, { modeloId: modelo.id, tamanhoId: ids[0] ?? '', cor: 'Preto' })
    }
    const patch = (id: string, sessao: string, corpo: object) =>
      http().patch(`/api/catalogo/variantes/${id}`).set('Authorization', sessao).send(corpo)

    it('ADMIN e ALMOXARIFE definem e limpam o mínimo; a resposta traz o campo', async () => {
      const v = await variante()
      const definido = await patch(v.id, admin, { estoqueMinimo: 12 })
      expect(definido.status).toBe(200)
      expect(definido.body).toMatchObject({ estoqueMinimo: 12, cor: 'Preto' })

      const almoxarife = await sessaoDe(app, 'ALMOXARIFE')
      const limpo = await patch(v.id, almoxarife, { estoqueMinimo: null })
      expect(limpo.status).toBe(200)
      expect(limpo.body).toMatchObject({ estoqueMinimo: null })

      const soCor = await patch(v.id, admin, { estoqueMinimo: 3 })
      expect(soCor.status).toBe(200)
      const renomeada = await patch(v.id, admin, { cor: 'Preto fosco' })
      expect(renomeada.body).toMatchObject({ estoqueMinimo: 3 })
    })

    it('ATENDENTE recebe 403 antes da validação', async () => {
      const v = await variante()
      const atendente = await sessaoDe(app, 'ATENDENTE')
      const res = await patch(v.id, atendente, { estoqueMinimo: -5 })
      expect(res.status).toBe(403)
    })

    it('negativo, fracionário ou acima do teto dá 400 em estoqueMinimo', async () => {
      const v = await variante()
      for (const valor of [-1, 2.5, 100_001]) {
        const res = await patch(v.id, admin, { estoqueMinimo: valor })
        expect(res.status).toBe(400)
        expect((res.body as ErroResposta).details?.[0]?.path).toBe('estoqueMinimo')
      }
    })
  })
})
