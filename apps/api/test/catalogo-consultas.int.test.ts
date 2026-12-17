import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  criarGrade,
  criarKit,
  criarModelo,
  criarTipo,
  criarVariante,
  sessaoDe,
} from './catalogo-util'
import { criarApp } from './helpers'

interface ErroResposta {
  code: string
  details?: { path: string; message: string }[]
}

describe('catálogo: resumo, busca e cores', () => {
  let app: NestExpressApplication
  let auth: string
  const http = () => request(app.getHttpServer())
  const get = (url: string) => http().get(url).set('Authorization', auth)

  beforeAll(async () => {
    app = await criarApp()
  })
  afterAll(async () => {
    await app.close()
  })
  beforeEach(async () => {
    auth = await sessaoDe(app, 'ATENDENTE')
  })

  it('o resumo conta só os ativos', async () => {
    const grade = await criarGrade(app, { tamanhos: ['P', 'M'] })
    await criarGrade(app, { nome: 'Inativa', ativo: false })
    const tipo = await criarTipo(app, { gradeId: grade.id })
    await criarTipo(app, { gradeId: grade.id, nome: 'Inativo', ativo: false })
    const modelo = await criarModelo(app, { tipoPecaId: tipo.id })
    const [p, m] = grade.tamanhos
    if (!p || !m) throw new Error('fixture')
    await criarVariante(app, { modeloId: modelo.id, tamanhoId: p.id })
    await criarVariante(app, { modeloId: modelo.id, tamanhoId: m.id, ativo: false })
    await criarKit(app, { itens: [{ tipoPecaId: tipo.id }] })
    await criarKit(app, { nome: 'Kit inativo', ativo: false, itens: [{ tipoPecaId: tipo.id }] })

    const res = await get('/api/catalogo/resumo')
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ grades: 1, tipos: 1, modelos: 1, variantes: 1, kits: 1 })
  })

  it('resumo e busca usam o ativo efetivo: tipo inativo esconde modelos e variantes', async () => {
    const grade = await criarGrade(app, { tamanhos: ['P'] })
    const tipo = await criarTipo(app, { gradeId: grade.id, nome: 'Túnica', ativo: false })
    const modelo = await criarModelo(app, { tipoPecaId: tipo.id, nome: 'Túnica longa' })
    await criarVariante(app, {
      modeloId: modelo.id,
      tamanhoId: grade.tamanhos[0]?.id ?? '',
      cor: 'Branca',
    })

    const resumo = await get('/api/catalogo/resumo')
    expect(resumo.body).toEqual({ grades: 1, tipos: 0, modelos: 0, variantes: 0, kits: 0 })
    const busca = await get('/api/catalogo/busca?q=tunica')
    expect(busca.body).toEqual({ tipos: [], modelos: [], variantes: [], kits: [] })
  })

  it('modelo inativo esconde as próprias variantes do resumo e da busca', async () => {
    const grade = await criarGrade(app, { tamanhos: ['P'] })
    const tipo = await criarTipo(app, { gradeId: grade.id, nome: 'Estola' })
    const modelo = await criarModelo(app, {
      tipoPecaId: tipo.id,
      nome: 'Estola lisa',
      ativo: false,
    })
    await criarVariante(app, {
      modeloId: modelo.id,
      tamanhoId: grade.tamanhos[0]?.id ?? '',
      cor: 'Dourada',
    })

    expect((await get('/api/catalogo/resumo')).body).toMatchObject({
      tipos: 1,
      modelos: 0,
      variantes: 0,
    })
    const busca = (await get('/api/catalogo/busca?q=estola')).body as {
      tipos: unknown[]
      modelos: unknown[]
      variantes: unknown[]
    }
    expect(busca.tipos).toHaveLength(1)
    expect(busca.modelos).toHaveLength(0)
    expect(busca.variantes).toHaveLength(0)
  })

  it('grade inativa não tira o tipo do resumo nem da busca', async () => {
    const grade = await criarGrade(app, { nome: 'Grade parada', ativo: false, tamanhos: ['U'] })
    await criarTipo(app, { gradeId: grade.id, nome: 'Faixa' })
    expect((await get('/api/catalogo/resumo')).body).toMatchObject({ grades: 0, tipos: 1 })
    const busca = (await get('/api/catalogo/busca?q=faixa')).body as { tipos: unknown[] }
    expect(busca.tipos).toHaveLength(1)
  })

  it('o resumo de um catálogo vazio é zero em tudo', async () => {
    expect((await get('/api/catalogo/resumo')).body).toEqual({
      grades: 0,
      tipos: 0,
      modelos: 0,
      variantes: 0,
      kits: 0,
    })
  })

  it('a busca acha sem acento e caixa, e limita a 5 por grupo', async () => {
    const grade = await criarGrade(app, { tamanhos: ['P'] })
    const tipo = await criarTipo(app, { gradeId: grade.id, nome: 'Jabô' })
    const modelo = await criarModelo(app, { tipoPecaId: tipo.id, nome: 'Jabô de renda' })
    const tamanhoId = grade.tamanhos[0]?.id ?? ''
    for (let i = 0; i < 7; i++) {
      await criarVariante(app, { modeloId: modelo.id, tamanhoId, cor: `Cor ${i}` })
      await criarModelo(app, { tipoPecaId: tipo.id, nome: `Jabô modelo ${i}` })
    }
    await criarKit(app, { nome: 'Kit com jabô', itens: [{ tipoPecaId: tipo.id }] })

    const res = await get('/api/catalogo/busca?q=JABO')
    expect(res.status).toBe(200)
    const corpo = res.body as {
      tipos: { nome: string }[]
      modelos: { nome: string; tipo: string }[]
      variantes: { rotulo: string; modeloId: string }[]
      kits: { nome: string }[]
    }
    expect(corpo.tipos).toHaveLength(1)
    expect(corpo.modelos).toHaveLength(5)
    expect(corpo.modelos[0]?.tipo).toBe('Jabô')
    expect(corpo.variantes).toHaveLength(5)
    expect(corpo.variantes[0]).toMatchObject({
      rotulo: 'Jabô de renda · P · Cor 0',
      modeloId: modelo.id,
    })
    expect(corpo.kits.map((k) => k.nome)).toEqual(['Kit com jabô'])
  })

  it('a busca por cor acha variantes', async () => {
    const grade = await criarGrade(app, { tamanhos: ['P'] })
    const tipo = await criarTipo(app, { gradeId: grade.id })
    const modelo = await criarModelo(app, { tipoPecaId: tipo.id })
    await criarVariante(app, {
      modeloId: modelo.id,
      tamanhoId: grade.tamanhos[0]?.id ?? '',
      cor: 'Amarelo ouro',
    })
    const res = await get('/api/catalogo/busca?q=OURO')
    expect((res.body as { variantes: unknown[] }).variantes).toHaveLength(1)
  })

  it('q curto ou ausente dá 400', async () => {
    for (const url of [
      '/api/catalogo/busca?q=a',
      '/api/catalogo/busca',
      '/api/catalogo/busca?q=%20%20',
    ]) {
      const res = await get(url)
      expect(res.status).toBe(400)
      expect((res.body as ErroResposta).details?.[0]?.path).toBe('q')
    }
  })

  it('as cores devolvem uma grafia por chave, ordenadas, com filtro', async () => {
    const grade = await criarGrade(app, { tamanhos: ['P', 'M'] })
    const tipo = await criarTipo(app, { gradeId: grade.id })
    const modelo = await criarModelo(app, { tipoPecaId: tipo.id })
    const [p, m] = grade.tamanhos
    if (!p || !m) throw new Error('fixture')
    await criarVariante(app, { modeloId: modelo.id, tamanhoId: p.id, cor: 'Azul royal' })
    await criarVariante(app, { modeloId: modelo.id, tamanhoId: m.id, cor: 'AZUL ROYAL' })
    await criarVariante(app, { modeloId: modelo.id, tamanhoId: p.id, cor: 'Preto' })

    const todas = await get('/api/catalogo/cores')
    expect(todas.status).toBe(200)
    expect(todas.body).toEqual({ data: ['Azul royal', 'Preto'] })
    const filtrada = await get('/api/catalogo/cores?q=PRE')
    expect(filtrada.body).toEqual({ data: ['Preto'] })
  })
})
