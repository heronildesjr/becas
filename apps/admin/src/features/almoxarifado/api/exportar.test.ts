import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSessaoStore } from '@/features/auth/sessao-store'
import { exportarSaldos } from './saldos.api'
import { exportarUnidades } from './unidades.api'

const USUARIO = {
  id: '0190f3c2-8a4e-7b1a-9c3d-2f6e5a4b3c21',
  nome: 'Teste',
  email: 'teste@exemplo.local',
  papel: 'ATENDENTE' as const,
}

function urlDe(entrada: string | URL | Request): string {
  if (typeof entrada === 'string') return entrada
  return entrada instanceof URL ? entrada.href : entrada.url
}

describe('exportar unidades e saldos', () => {
  beforeEach(() => {
    useSessaoStore.setState({ status: 'autenticado', usuario: USUARIO, accessToken: 'token' })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('leva busca, ordem e filtros da tela, sem a página', async () => {
    const fetchMock = vi.fn((_entrada: string | URL | Request, _init?: RequestInit) =>
      Promise.resolve(new Response('﻿Código\r\n', { status: 200 })),
    )
    vi.stubGlobal('fetch', fetchMock)
    const params = { page: 3, pageSize: 20, q: 'beca', sort: 'codigo', order: 'asc' }
    await exportarUnidades({ ...params, status: 'DISPONIVEL' })
    await exportarSaldos({ ...params, tipoPecaId: 'abc' })
    const urls = fetchMock.mock.calls.map(([entrada]) => urlDe(entrada))
    expect(urls).toEqual([
      '/api/almoxarifado/unidades/exportar?q=beca&sort=codigo&order=asc&status=DISPONIVEL',
      '/api/almoxarifado/saldos/exportar?q=beca&sort=codigo&order=asc&tipoPecaId=abc',
    ])
  })

  it('o 409 do teto chega como erro com a mensagem do servidor', async () => {
    const mensagem = 'Mais de 20.000 linhas (25000): filtre antes de exportar'
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response(JSON.stringify({ statusCode: 409, code: 'CONFLITO', message: mensagem }), {
            status: 409,
            headers: { 'Content-Type': 'application/json' },
          }),
        ),
      ),
    )
    await expect(exportarUnidades({})).rejects.toThrow(mensagem)
  })
})
