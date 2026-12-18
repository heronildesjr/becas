import type { NestExpressApplication } from '@nestjs/platform-express'
import {
  PERMISSOES_ALMOXARIFADO,
  type PapelEquipe,
  type PermissaoAlmoxarifado,
} from '@becas/shared'
import request from 'supertest'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { conferirConsistencia, sessaoDe } from './almoxarifado-util'
import { criarApp } from './helpers'

type Metodo = 'get' | 'post' | 'patch'
interface Rota {
  metodo: Metodo
  url: string
  permissao: PermissaoAlmoxarifado
}

const ID = '018f0000-0000-7000-8000-000000000001'

const ROTAS: Rota[] = [
  { metodo: 'get', url: '/api/almoxarifado/locais', permissao: 'lerEstoque' },
  { metodo: 'post', url: '/api/almoxarifado/locais', permissao: 'operar' },
  { metodo: 'patch', url: `/api/almoxarifado/locais/${ID}`, permissao: 'operar' },
  { metodo: 'get', url: '/api/almoxarifado/fornecedores', permissao: 'lerEntradas' },
  { metodo: 'post', url: '/api/almoxarifado/fornecedores', permissao: 'operar' },
  { metodo: 'get', url: '/api/almoxarifado/lotes', permissao: 'lerEntradas' },
  { metodo: 'get', url: `/api/almoxarifado/lotes/${ID}`, permissao: 'lerEntradas' },
  { metodo: 'post', url: '/api/almoxarifado/lotes', permissao: 'operar' },
  { metodo: 'post', url: '/api/almoxarifado/movimentos', permissao: 'operar' },
  { metodo: 'post', url: '/api/almoxarifado/baixas', permissao: 'baixar' },
  { metodo: 'post', url: '/api/arquivos/fotos', permissao: 'operar' },
  { metodo: 'get', url: '/api/almoxarifado/unidades', permissao: 'lerEstoque' },
  { metodo: 'get', url: '/api/almoxarifado/unidades/por-codigo/B0000018', permissao: 'lerEstoque' },
  { metodo: 'get', url: `/api/almoxarifado/unidades/${ID}`, permissao: 'lerEstoque' },
  { metodo: 'get', url: `/api/almoxarifado/unidades/${ID}/movimentos`, permissao: 'lerEstoque' },
  { metodo: 'get', url: '/api/almoxarifado/saldos', permissao: 'lerEstoque' },
  { metodo: 'get', url: `/api/almoxarifado/saldos/${ID}`, permissao: 'lerEstoque' },
  { metodo: 'get', url: `/api/almoxarifado/saldos/${ID}/movimentos`, permissao: 'lerEstoque' },
  { metodo: 'get', url: '/api/almoxarifado/movimentos', permissao: 'lerEntradas' },
  { metodo: 'get', url: '/api/almoxarifado/resumo', permissao: 'lerEstoque' },
  { metodo: 'get', url: '/api/almoxarifado/busca?q=ab', permissao: 'lerEstoque' },
]

const PAPEIS: PapelEquipe[] = ['ADMIN', 'ALMOXARIFE', 'ATENDENTE']

describe('almoxarifado: permissões por papel', () => {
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

  const chamar = (rota: Rota, token: string) =>
    request(app.getHttpServer())
      [rota.metodo](rota.url)
      .set('Authorization', token)
      .send(rota.metodo === 'get' ? undefined : {})

  for (const rota of ROTAS) {
    for (const papel of PAPEIS) {
      const permitidos: readonly PapelEquipe[] = PERMISSOES_ALMOXARIFADO[rota.permissao]
      const pode = permitidos.includes(papel)
      it(`${rota.metodo.toUpperCase()} ${rota.url.replace(ID, ':id')} com ${papel}: ${pode ? 'passa pelo papel' : '403'}`, async () => {
        const res = await chamar(rota, tokens.get(papel) ?? '')
        if (pode) {
          // corpo vazio: o papel passou e quem recusa é a validação ou o recurso
          expect(res.status).not.toBe(403)
          expect(res.status).not.toBe(401)
        } else {
          expect(res.status).toBe(403)
          expect(res.body).toMatchObject({ code: 'SEM_PERMISSAO' })
        }
      })
    }
  }

  it('o papel é checado antes da validação do corpo', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/almoxarifado/baixas')
      .set('Authorization', tokens.get('ALMOXARIFE') ?? '')
      .send({ lixo: true })
    expect(res.status).toBe(403)
    const valida = await request(app.getHttpServer())
      .post('/api/almoxarifado/baixas')
      .set('Authorization', tokens.get('ADMIN') ?? '')
      .send({ lixo: true })
    expect(valida.status).toBe(400)
  })

  it('só o administrador baixa; o almoxarife e o atendente não', () => {
    expect(PERMISSOES_ALMOXARIFADO.baixar).toEqual(['ADMIN'])
    expect(PERMISSOES_ALMOXARIFADO.lerEstoque).toContain('ATENDENTE')
    expect(PERMISSOES_ALMOXARIFADO.lerEntradas).not.toContain('ATENDENTE')
  })

  it('sem sessão, tudo responde 401', async () => {
    for (const rota of ROTAS) {
      const res = await request(app.getHttpServer())[rota.metodo](rota.url).send(undefined)
      expect(res.status, rota.url).toBe(401)
    }
  })
})
