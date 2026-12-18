import { describe, expect, it } from 'vitest'
import { descreverProximosLimiares, proximosLimiares } from './ficha-unidade'

describe('proximosLimiares', () => {
  it('só os que ainda não foram alcançados, em ordem', () => {
    expect(proximosLimiares(12, [30, 10, 20])).toEqual([20, 30])
    expect(proximosLimiares(20, [10, 20, 30])).toEqual([30])
    expect(proximosLimiares(0, [])).toEqual([])
  })
})

describe('descreverProximosLimiares', () => {
  it('escreve em português', () => {
    expect(descreverProximosLimiares(12, [10, 20, 30])).toBe('20 e 30 usos')
    expect(descreverProximosLimiares(25, [10, 20, 30])).toBe('30 usos')
    expect(descreverProximosLimiares(5, [10, 20, 30])).toBe('10, 20 e 30 usos')
    expect(descreverProximosLimiares(40, [10, 20, 30])).toBe('Nenhum à frente')
  })
})
