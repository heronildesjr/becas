import type { NestExpressApplication } from '@nestjs/platform-express'
import { PERMISSOES_ESTOQUE, type PapelEquipe, type PermissaoEstoque } from '@becas/shared'
import request from 'supertest'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { conferirConsistencia, sessaoDe } from './almoxarifado-util'
import { criarApp } from './helpers'

type Metodo = 'get' | 'post'
interface Rota {
  metodo: Metodo
  url: string
  permissao: PermissaoEstoque
}

const ID = '018f0000-0000-7000-8000-000000000001'
const C = `/api/estoque/contagens/${ID}`

/** Matriz rota x papel das rotas novas da F3 (D-095): o papel é checado antes da validação. */
const ROTAS: Rota[] = [
  { metodo: 'get', url: '/api/estoque/contagens', permissao: 'contar' },
  { metodo: 'post', url: '/api/estoque/contagens', permissao: 'contar' },
  { metodo: 'get', url: C, permissao: 'contar' },
  { metodo: 'get', url: `${C}/itens`, permissao: 'contar' },
  { metodo: 'get', url: `${C}/relatorio.csv`, permissao: 'contar' },
  { metodo: 'post', url: `${C}/leituras`, permissao: 'contar' },
  { metodo: 'post', url: `${C}/leituras/remover`, permissao: 'contar' },
  { metodo: 'post', url: `${C}/quantidades`, permissao: 'contar' },
  { metodo: 'post', url: `${C}/encerrar`, permissao: 'contar' },
  { metodo: 'post', url: `${C}/reabrir`, permissao: 'contar' },
  { metodo: 'post', url: `${C}/cancelar`, permissao: 'contar' },
  { metodo: 'post', url: `${C}/aprovar`, permissao: 'aprovarContagem' },
  { metodo: 'get', url: '/api/estoque/montaveis', permissao: 'lerPainel' },
  { metodo: 'get', url: '/api/estoque/alertas', permissao: 'lerAlertas' },
  { metodo: 'get', url: '/api/estoque/painel/resumo', permissao: 'lerPainel' },
  { metodo: 'get', url: '/api/estoque/painel/condicao', permissao: 'lerPainel' },
  { metodo: 'get', url: '/api/estoque/painel/envelhecimento', permissao: 'lerPainel' },
  { metodo: 'get', url: '/api/estoque/painel/tamanhos', permissao: 'lerPainel' },
  { metodo: 'get', url: '/api/estoque/painel/valor', permissao: 'lerCusto' },
  { metodo: 'get', url: '/api/estoque/painel/paradas', permissao: 'lerPainel' },
  { metodo: 'get', url: '/api/estoque/painel/fila', permissao: 'lerPainel' },
  { metodo: 'get', url: '/api/estoque/painel/acuracidade', permissao: 'lerPainel' },
  { metodo: 'get', url: '/api/estoque/painel/perdas', permissao: 'lerPainel' },
  { metodo: 'get', url: '/api/almoxarifado/unidades/exportar', permissao: 'lerPainel' },
  { metodo: 'get', url: '/api/almoxarifado/saldos/exportar', permissao: 'lerPainel' },
]

const PAPEIS: PapelEquipe[] = ['ADMIN', 'ALMOXARIFE', 'ATENDENTE']

describe('estoque: permissões por papel', () => {
  let app: NestExpressApplication
  const tokens = new Map<PapelEquipe, string>()

  beforeAll(async () => {
    app = await criarApp()
  })
  afterEach(async () => {
    await conferirConsistencia(app)
  })
  beforeEach(async () => {
    for (const papel of PAPEIS) tokens.set(papel, await sessaoDe(app, papel))
  })
  afterAll(async () => {
    await app.close()
  })

  const chamar = (rota: Rota, token: string, corpo: object = {}) =>
    request(app.getHttpServer())
      [rota.metodo](rota.url)
      .set('Authorization', token)
      .send(rota.metodo === 'get' ? undefined : corpo)

  for (const rota of ROTAS) {
    for (const papel of PAPEIS) {
      const permitidos: readonly PapelEquipe[] = PERMISSOES_ESTOQUE[rota.permissao]
      const pode = permitidos.includes(papel)
      it(`${rota.metodo.toUpperCase()} ${rota.url.replace(ID, ':id')} com ${papel}: ${pode ? 'passa pelo papel' : '403'}`, async () => {
        const res = await chamar(rota, tokens.get(papel) ?? '')
        if (pode) {
          // corpo vazio ou contagem que não existe: quem recusa é a validação ou o recurso
          expect(res.status).not.toBe(403)
          expect(res.status).not.toBe(401)
        } else {
          expect(res.status).toBe(403)
          expect(res.body).toMatchObject({ code: 'SEM_PERMISSAO' })
        }
      })
    }
  }

  it('o papel é checado antes da validação', async () => {
    const aprovar = ROTAS.find((r) => r.url.endsWith('/aprovar'))
    const abrir = ROTAS.find((r) => r.metodo === 'post' && r.url === '/api/estoque/contagens')
    if (aprovar === undefined || abrir === undefined) throw new Error('rotas')
    expect((await chamar(abrir, tokens.get('ATENDENTE') ?? '', { lixo: true })).status).toBe(403)
    expect((await chamar(abrir, tokens.get('ADMIN') ?? '', { lixo: true })).status).toBe(400)
    const comIdRuim = {
      metodo: 'post' as const,
      url: '/api/estoque/contagens/x/aprovar',
      permissao: 'aprovarContagem' as const,
    }
    expect((await chamar(comIdRuim, tokens.get('ALMOXARIFE') ?? '')).status).toBe(403)
    expect((await chamar(comIdRuim, tokens.get('ADMIN') ?? '')).status).toBe(400)
  })

  it('aprovar é só do administrador; o atendente lê o painel sem custo', () => {
    expect(PERMISSOES_ESTOQUE.aprovarContagem).toEqual(['ADMIN'])
    expect(PERMISSOES_ESTOQUE.lerPainel).toContain('ATENDENTE')
    expect(PERMISSOES_ESTOQUE.lerCusto).not.toContain('ATENDENTE')
  })

  it('sem sessão, tudo responde 401', async () => {
    for (const rota of ROTAS) {
      const res = await request(app.getHttpServer())[rota.metodo](rota.url).send(undefined)
      expect(res.status, rota.url).toBe(401)
    }
  })
})
