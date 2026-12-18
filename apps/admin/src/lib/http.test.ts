import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSessaoStore } from '@/features/auth/sessao-store'
import { baixarArquivo, http, nomeDoContentDisposition } from './http'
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

  describe('corpo bruto', () => {
    it('postBinario manda o blob com o tipo da imagem e repete igual depois do 401', async () => {
      const schema = await schemaSimples()
      const chamadas: { url: string; tipo: string | null; auth: string | null; corpo: unknown }[] =
        []
      vi.stubGlobal(
        'fetch',
        vi.fn((entrada: string | URL | Request, init?: RequestInit) => {
          const url = urlDe(entrada)
          if (url.endsWith('/auth/refresh')) {
            return Promise.resolve(json({ accessToken: 'novo', usuario: USUARIO }))
          }
          const headers = new Headers(init?.headers)
          chamadas.push({
            url,
            tipo: headers.get('Content-Type'),
            auth: headers.get('Authorization'),
            corpo: init?.body,
          })
          return Promise.resolve(
            headers.get('Authorization') === 'Bearer novo'
              ? json({ ok: true }, 201)
              : erro(401, 'NAO_AUTENTICADO'),
          )
        }),
      )
      const foto = new Blob(['jpeg'], { type: 'image/jpeg' })

      await expect(
        http.postBinario('/arquivos/fotos', schema, foto, 'image/jpeg'),
      ).resolves.toEqual({ ok: true })

      expect(chamadas).toHaveLength(2)
      for (const chamada of chamadas) {
        expect(chamada.url).toBe('/api/arquivos/fotos')
        expect(chamada.tipo).toBe('image/jpeg')
        expect(chamada.corpo).toBe(foto)
      }
      expect(chamadas[1]?.auth).toBe('Bearer novo')
    })

    it('postTexto manda o texto como text/csv com a query', async () => {
      const schema = await schemaSimples()
      const fetchMock = vi.fn((_entrada: string | URL | Request, _init?: RequestInit) =>
        Promise.resolve(json({ ok: true })),
      )
      vi.stubGlobal('fetch', fetchMock)

      await http.postTexto('/almoxarifado/lotes/importacao/previa', schema, 'a;b', 'text/csv', {
        tipo: 'LEGADO',
        data: '2026-12-01',
        fornecedorId: undefined,
      })

      const [url, init] = fetchMock.mock.calls[0] ?? []
      expect(url).toBe('/api/almoxarifado/lotes/importacao/previa?tipo=LEGADO&data=2026-12-01')
      expect(init?.body).toBe('a;b')
      expect(new Headers(init?.headers).get('Content-Type')).toBe('text/csv')
    })

    it('erro do servidor no envio bruto vira ErroApi com os detalhes', async () => {
      const schema = await schemaSimples()
      vi.stubGlobal(
        'fetch',
        vi.fn(() =>
          Promise.resolve(
            json(
              {
                statusCode: 400,
                code: 'VALIDACAO',
                message: 'Arquivo inválido',
                details: [{ path: 'arquivo', message: 'Arquivo vazio' }],
              },
              400,
            ),
          ),
        ),
      )

      const falha = await http
        .postBinario('/arquivos/fotos', schema, new Blob(['x']), 'image/png')
        .catch((e: unknown) => e)

      expect(falha).toBeInstanceOf(ErroApi)
      expect((falha as ErroApi).details).toEqual([{ path: 'arquivo', message: 'Arquivo vazio' }])
    })
  })
})

describe('nomeDoContentDisposition', () => {
  it('lê o nome com e sem aspas e na forma estendida', () => {
    expect(nomeDoContentDisposition('attachment; filename="saldos-2026-12-18.csv"')).toBe(
      'saldos-2026-12-18.csv',
    )
    expect(nomeDoContentDisposition('attachment; filename=unidades.csv')).toBe('unidades.csv')
    expect(nomeDoContentDisposition("attachment; filename*=UTF-8''contagem%204.csv")).toBe(
      'contagem 4.csv',
    )
  })

  it('sem cabeçalho ou sem nome dá nulo', () => {
    expect(nomeDoContentDisposition(null)).toBeNull()
    expect(nomeDoContentDisposition('attachment')).toBeNull()
  })
})

describe('baixarArquivo', () => {
  beforeEach(() => {
    useSessaoStore.setState({ status: 'autenticado', usuario: USUARIO, accessToken: 'token' })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('manda o token e a query e devolve o arquivo com o nome do servidor', async () => {
    const fetchMock = vi.fn((_entrada: string | URL | Request, _init?: RequestInit) =>
      Promise.resolve(
        new Response('\uFEFFCódigo\r\n', {
          status: 200,
          headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': 'attachment; filename="unidades-2026-12-18.csv"',
          },
        }),
      ),
    )
    vi.stubGlobal('fetch', fetchMock)
    const arquivo = await baixarArquivo('/almoxarifado/unidades/exportar', { status: 'DISPONIVEL' })
    const [entrada, init] = fetchMock.mock.calls[0] ?? []
    expect(urlDe(entrada ?? '')).toBe('/api/almoxarifado/unidades/exportar?status=DISPONIVEL')
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer token')
    expect(arquivo.nomeArquivo).toBe('unidades-2026-12-18.csv')
    expect(await arquivo.blob.text()).toContain('Código')
  })

  it('o 409 do teto de linhas vira ErroApi com a mensagem do servidor', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          json(
            {
              statusCode: 409,
              code: 'CONFLITO',
              message: 'Mais de 20.000 linhas (20.001): filtre antes de exportar',
              details: [
                { path: 'q', message: 'Mais de 20.000 linhas (20.001): filtre antes de exportar' },
              ],
            },
            409,
          ),
        ),
      ),
    )
    const falha = await baixarArquivo('/almoxarifado/saldos/exportar').catch((e: unknown) => e)
    expect(falha).toBeInstanceOf(ErroApi)
    expect((falha as ErroApi).message).toBe(
      'Mais de 20.000 linhas (20.001): filtre antes de exportar',
    )
  })
})
