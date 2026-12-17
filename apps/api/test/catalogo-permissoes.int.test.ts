import type { NestExpressApplication } from '@nestjs/platform-express'
import type { PapelEquipe } from '@becas/shared'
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

type Metodo = 'get' | 'post' | 'patch'
interface Chamada {
  nome: string
  metodo: Metodo
  url: string
  corpo?: object
}

describe('catálogo: permissões por papel', () => {
  let app: NestExpressApplication
  const http = () => request(app.getHttpServer())

  beforeAll(async () => {
    app = await criarApp()
  })
  afterAll(async () => {
    await app.close()
  })

  // Dados que cada papel enxerga; as chamadas de escrita usam corpos válidos
  // (o papel é checado antes da validação, mas o ADMIN e o ALMOXARIFE precisam de 2xx).
  let escritas: { estrutura: Chamada[]; itens: Chamada[] }
  const LISTAS = [
    '/api/catalogo/grades',
    '/api/catalogo/tipos',
    '/api/catalogo/modelos',
    '/api/catalogo/variantes',
    '/api/catalogo/kits',
    '/api/catalogo/resumo',
    '/api/catalogo/busca?q=beca',
    '/api/catalogo/cores',
  ]

  beforeEach(async () => {
    const grade = await criarGrade(app, { nome: 'Becas', tamanhos: ['P', 'M'] })
    const tipo = await criarTipo(app, { gradeId: grade.id })
    const modelo = await criarModelo(app, { tipoPecaId: tipo.id })
    const tamanhoId = grade.tamanhos[0]?.id ?? ''
    const variante = await criarVariante(app, { modeloId: modelo.id, tamanhoId })
    const kit = await criarKit(app, { itens: [{ tipoPecaId: tipo.id }] })
    const item = {
      tipoPecaId: tipo.id,
      modeloId: null,
      qtd: 1,
      obrigatorio: true,
      regraCor: 'FIXA',
      condicaoMin: null,
    }
    escritas = {
      estrutura: [
        {
          nome: 'POST grades',
          metodo: 'post',
          url: '/api/catalogo/grades',
          corpo: {
            nome: 'Nova grade',
            tamanhos: [{ rotulo: 'U', medidaMin: null, medidaMax: null }],
          },
        },
        {
          nome: 'PATCH grades',
          metodo: 'patch',
          url: `/api/catalogo/grades/${grade.id}`,
          corpo: { ativo: true },
        },
        {
          nome: 'POST tipos',
          metodo: 'post',
          url: '/api/catalogo/tipos',
          corpo: {
            nome: 'Novo tipo',
            rastreio: 'UNITARIO',
            gradeId: grade.id,
            condicaoMinLocacao: 'USADA',
            limiaresReavaliacao: [],
            prepDias: 1,
            higienizacaoDias: 2,
          },
        },
        {
          nome: 'PATCH tipos',
          metodo: 'patch',
          url: `/api/catalogo/tipos/${tipo.id}`,
          corpo: { prepDias: 2 },
        },
        {
          nome: 'POST kits',
          metodo: 'post',
          url: '/api/catalogo/kits',
          corpo: { nome: 'Novo kit', descricao: null, itens: [item] },
        },
        {
          nome: 'PATCH kits',
          metodo: 'patch',
          url: `/api/catalogo/kits/${kit.id}`,
          corpo: { descricao: 'Texto' },
        },
      ],
      itens: [
        {
          nome: 'POST modelos',
          metodo: 'post',
          url: '/api/catalogo/modelos',
          corpo: { tipoPecaId: tipo.id, nome: 'Novo modelo', descricao: null },
        },
        {
          nome: 'PATCH modelos',
          metodo: 'patch',
          url: `/api/catalogo/modelos/${modelo.id}`,
          corpo: { descricao: 'Texto' },
        },
        {
          nome: 'POST variantes/lote/previa',
          metodo: 'post',
          url: '/api/catalogo/variantes/lote/previa',
          corpo: { modeloId: modelo.id, tamanhoIds: [tamanhoId], cores: ['Azul'] },
        },
        {
          nome: 'POST variantes/lote',
          metodo: 'post',
          url: '/api/catalogo/variantes/lote',
          corpo: { modeloId: modelo.id, tamanhoIds: [tamanhoId], cores: ['Verde'] },
        },
        {
          nome: 'PATCH variantes',
          metodo: 'patch',
          url: `/api/catalogo/variantes/${variante.id}`,
          corpo: { cor: 'Branco' },
        },
      ],
    }
  })

  const chamar = (c: Chamada, auth?: string) => {
    const req = http()[c.metodo](c.url)
    if (auth) void req.set('Authorization', auth)
    return c.corpo ? req.send(c.corpo) : req
  }

  it('toda rota exige token', async () => {
    const id = '0198a000-0000-7000-8000-000000000000'
    const todas: Chamada[] = [
      ...LISTAS.map((url): Chamada => ({ nome: url, metodo: 'get', url })),
      ...['grades', 'tipos', 'modelos', 'kits'].map((r): Chamada => ({
        nome: r,
        metodo: 'get',
        url: `/api/catalogo/${r}/${id}`,
      })),
      ...escritas.estrutura,
      ...escritas.itens,
    ]
    for (const chamada of todas) {
      const res = await chamar(chamada)
      expect(res.status, chamada.nome).toBe(401)
    }
  })

  it.each<PapelEquipe>(['ADMIN', 'ALMOXARIFE', 'ATENDENTE'])(
    '%s lê todas as listas e consultas',
    async (papel) => {
      const auth = await sessaoDe(app, papel)
      for (const url of LISTAS) {
        const res = await http().get(url).set('Authorization', auth)
        expect(res.status, url).toBe(200)
      }
    },
  )

  it('ATENDENTE recebe 403 em toda escrita', async () => {
    const auth = await sessaoDe(app, 'ATENDENTE')
    for (const chamada of [...escritas.estrutura, ...escritas.itens]) {
      expect((await chamar(chamada, auth)).status, chamada.nome).toBe(403)
    }
  })

  it('ALMOXARIFE recebe 403 em grades, tipos e kits e 2xx em modelos e variantes', async () => {
    const auth = await sessaoDe(app, 'ALMOXARIFE')
    for (const chamada of escritas.estrutura) {
      expect((await chamar(chamada, auth)).status, chamada.nome).toBe(403)
    }
    for (const chamada of escritas.itens) {
      const status = (await chamar(chamada, auth)).status
      expect(status, chamada.nome).toBeGreaterThanOrEqual(200)
      expect(status, chamada.nome).toBeLessThan(300)
    }
  })

  /**
   * O papel é checado antes de validar corpo e parâmetro: corpo vazio e :id inválido devem
   * dar 403 (nunca 400 nem 404, que vazariam a forma do recurso a quem não pode escrever).
   */
  function variacoesInvalidas(chamadas: Chamada[]): Chamada[] {
    return chamadas.flatMap((c): Chamada[] => {
      const lista: Chamada[] = [{ ...c, nome: `${c.nome} com corpo {}`, corpo: {} }]
      if (/\/[0-9a-f-]{36}$/.test(c.url)) {
        lista.push({
          ...c,
          nome: `${c.nome} com :id inválido`,
          url: c.url.replace(/[^/]+$/, 'invalido'),
        })
      }
      return lista
    })
  }

  it('ATENDENTE recebe 403 com corpo {} e :id inválido', async () => {
    const auth = await sessaoDe(app, 'ATENDENTE')
    const todas = variacoesInvalidas([...escritas.estrutura, ...escritas.itens])
    expect(todas.length).toBeGreaterThan(0)
    for (const chamada of todas) {
      expect((await chamar(chamada, auth)).status, chamada.nome).toBe(403)
    }
  })

  it('ALMOXARIFE recebe 403 com corpo {} e :id inválido em grades, tipos e kits', async () => {
    const auth = await sessaoDe(app, 'ALMOXARIFE')
    const todas = variacoesInvalidas(escritas.estrutura)
    expect(todas.length).toBeGreaterThan(0)
    for (const chamada of todas) {
      expect((await chamar(chamada, auth)).status, chamada.nome).toBe(403)
    }
  })

  it('ADMIN recebe 2xx em toda escrita', async () => {
    const auth = await sessaoDe(app, 'ADMIN')
    for (const chamada of [...escritas.estrutura, ...escritas.itens]) {
      const status = (await chamar(chamada, auth)).status
      expect(status, chamada.nome).toBeGreaterThanOrEqual(200)
      expect(status, chamada.nome).toBeLessThan(300)
    }
  })
})
