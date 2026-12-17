import { describe, expect, it } from 'vitest'
import { limiarPendente } from './reavaliacao'

describe('limiarPendente', () => {
  const limiares = [10, 25]

  it.each([
    [9, 0, null],
    [10, 0, 10],
    [26, 0, 25],
    [26, 10, 25],
    [26, 25, null],
    [12, 12, null],
    [25, 10, 25],
    [24, 10, null],
  ])('usos %i, última avaliação %i: %s', (usos, ultima, esperado) => {
    expect(limiarPendente(usos, ultima, limiares)).toBe(esperado)
  })

  it('sem limiares nunca há pendência', () => {
    expect(limiarPendente(100, 0, [])).toBeNull()
  })

  it('não depende da ordem dos limiares', () => {
    expect(limiarPendente(26, 0, [25, 10])).toBe(25)
  })
})
