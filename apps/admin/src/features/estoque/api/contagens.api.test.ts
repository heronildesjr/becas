import { describe, expect, it } from 'vitest'
import { ErroApi } from '@/lib/http-error'
import { erroDeEstado } from './contagens.api'

describe('erroDeEstado (F3-REV-13)', () => {
  it('só o 409 de status da contagem pede recarga', () => {
    const status = [{ path: 'status', message: 'A contagem 3 está em revisão' }]
    expect(erroDeEstado(new ErroApi(409, 'x', 'CONFLITO', status))).toBe(true)
    expect(
      erroDeEstado(new ErroApi(409, 'x', 'CONFLITO', [{ path: 'localId', message: 'x' }])),
    ).toBe(false)
    expect(erroDeEstado(new ErroApi(400, 'x', 'VALIDACAO', status))).toBe(false)
    expect(erroDeEstado(new Error('x'))).toBe(false)
  })
})
