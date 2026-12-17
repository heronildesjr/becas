import { HttpException, HttpStatus, type ArgumentsHost } from '@nestjs/common'
import { describe, expect, it, vi } from 'vitest'
import { ErroFilter } from './erro.filter'

function executar(excecao: unknown): { status: number; corpo: unknown } {
  const json = vi.fn()
  const status = vi.fn(() => ({ json }))
  const host = {
    switchToHttp: () => ({ getResponse: () => ({ status }) }),
  } as unknown as ArgumentsHost
  new ErroFilter().catch(excecao, host)
  return {
    status: (status.mock.calls[0] as unknown as [number])[0],
    corpo: json.mock.calls[0]?.[0],
  }
}

describe('ErroFilter', () => {
  it('503 vira ERRO_INTERNO com a mensagem de serviço indisponível', () => {
    const { status, corpo } = executar(new HttpException('x', HttpStatus.SERVICE_UNAVAILABLE))
    expect(status).toBe(503)
    expect(corpo).toEqual({
      statusCode: 503,
      code: 'ERRO_INTERNO',
      message: 'Serviço indisponível',
    })
  })

  it.each([
    [405, 'NAO_ENCONTRADO'],
    [406, 'VALIDACAO'],
    [413, 'VALIDACAO'],
    [415, 'VALIDACAO'],
  ])('HttpException %i mantém o status', (codigoHttp, code) => {
    const { status, corpo } = executar(new HttpException('x', codigoHttp))
    expect(status).toBe(codigoHttp)
    expect(corpo).toMatchObject({ statusCode: codigoHttp, code })
  })

  it('erro desconhecido vira 500 genérico', () => {
    const { status, corpo } = executar(new Error('boom'))
    expect(status).toBe(500)
    expect(corpo).toMatchObject({ code: 'ERRO_INTERNO' })
  })
})
