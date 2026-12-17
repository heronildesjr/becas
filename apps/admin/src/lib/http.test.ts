import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSessaoStore } from '@/features/auth/sessao-store'
import { http } from './http'
import { ErroApi } from './http-error'

const USUARIO = {
  id: '0190f3c2-8a4e-7b1a-9c3d-2f6e5a4b3c21',
  nome: 'Teste',
  email: 'teste@exemplo.local',
  papel: 'ADMIN' as const,
}

function json(corpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function urlDe(entrada: string | URL | Request): string {
  if (typeof entrada === 'string') return entrada
  return entrada instanceof URL ? entrada.href : entrada.url
}

function erro(status: number, code: string, message = 'erro'): Response {
  return json({ statusCode: status, code, message }, status)
}

describe('cliente http', () => {
  beforeEach(() => {
    useSessaoStore.setState({ status: 'autenticado', usuario: USUARIO, accessToken: 'velho' })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  async function schemaSimples() {
    const { z } = await import('zod')
    return z.object({ ok: z.boolean() })
  }

  it('várias requisições com 401 disparam uma única renovação e são repetidas', async () => {
    const schema = await schemaSimples()
    let renovacoes = 0
    const fetchMock = vi.fn((entrada: string | URL | Request, init?: RequestInit) => {
      const url = urlDe(entrada)
      if (url.endsWith('/auth/refresh')) {
        renovacoes += 1
        return Promise.resolve(json({ accessToken: 'novo', usuario: USUARIO }))
      }
      const headers = new Headers(init?.headers)
      if (headers.get('Authorization') === 'Bearer novo') return Promise.resolve(json({ ok: true }))
      return Promise.resolve(erro(401, 'NAO_AUTENTICADO'))
    })
    vi.stubGlobal('fetch', fetchMock)

    const respostas = await Promise.all([
      http.get('/a', schema),
      http.get('/b', schema),
      http.get('/c', schema),
    ])

    expect(respostas).toEqual([{ ok: true }, { ok: true }, { ok: true }])
    expect(renovacoes).toBe(1)
    expect(useSessaoStore.getState().accessToken).toBe('novo')
  })

  it('renovação recusada encerra a sessão e devolve o erro 401', async () => {
    const schema = await schemaSimples()
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(erro(401, 'NAO_AUTENTICADO', 'Sessão expirada'))),
    )

    const falha = await http.get('/a', schema).catch((e: unknown) => e)

    expect(falha).toBeInstanceOf(ErroApi)
    expect((falha as ErroApi).status).toBe(401)
    expect(useSessaoStore.getState().status).toBe('anonimo')
    expect(useSessaoStore.getState().accessToken).toBeNull()
  })

  it('refresh repetido espera e tenta de novo uma vez', async () => {
    vi.useFakeTimers()
    const schema = await schemaSimples()
    let tentativas = 0
    vi.stubGlobal(
      'fetch',
      vi.fn((entrada: string | URL | Request, init?: RequestInit) => {
        const url = urlDe(entrada)
        if (url.endsWith('/auth/refresh')) {
          tentativas += 1
          return Promise.resolve(
            tentativas === 1
              ? erro(401, 'REFRESH_REPETIDO')
              : json({ accessToken: 'novo', usuario: USUARIO }),
          )
        }
        const headers = new Headers(init?.headers)
        return Promise.resolve(
          headers.get('Authorization') === 'Bearer novo'
            ? json({ ok: true })
            : erro(401, 'NAO_AUTENTICADO'),
        )
      }),
    )

    const pendente = http.get('/a', schema)
    await vi.advanceTimersByTimeAsync(300)

    await expect(pendente).resolves.toEqual({ ok: true })
    expect(tentativas).toBe(2)
  })

  it('401 do login não tenta renovar', async () => {
    const schema = await schemaSimples()
    const fetchMock = vi.fn(() =>
      Promise.resolve(erro(401, 'CREDENCIAIS_INVALIDAS', 'E-mail ou senha inválidos')),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      http.post('/auth/login', schema, { email: 'a', senha: 'b' }),
    ).rejects.toMatchObject({
      status: 401,
      code: 'CREDENCIAIS_INVALIDAS',
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
