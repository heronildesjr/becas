import { describe, expect, it } from 'vitest'
import { calcularDimensoes, ehImagem, excedeLimiteDeEnvio } from './reduzir-imagem'

describe('calcularDimensoes', () => {
  it('reduz o lado maior para 1600 e mantém a proporção', () => {
    expect(calcularDimensoes(4000, 3000)).toEqual({ largura: 1600, altura: 1200 })
    expect(calcularDimensoes(3000, 4000)).toEqual({ largura: 1200, altura: 1600 })
  })

  it('nunca amplia', () => {
    expect(calcularDimensoes(800, 600)).toEqual({ largura: 800, altura: 600 })
    expect(calcularDimensoes(1600, 1600)).toEqual({ largura: 1600, altura: 1600 })
  })

  it('arredonda e garante pelo menos 1 px em cada lado', () => {
    expect(calcularDimensoes(10_000, 3)).toEqual({ largura: 1600, altura: 1 })
    expect(calcularDimensoes(1601, 1000)).toEqual({ largura: 1600, altura: 999 })
  })

  it('aceita outro limite', () => {
    expect(calcularDimensoes(2000, 1000, 500)).toEqual({ largura: 500, altura: 250 })
  })

  it('dimensão inválida vira 1 por 1 em vez de quebrar', () => {
    expect(calcularDimensoes(0, 0)).toEqual({ largura: 1, altura: 1 })
    expect(calcularDimensoes(Number.NaN, 10)).toEqual({ largura: 1, altura: 1 })
  })
})

describe('limite de envio e tipo', () => {
  it('2 MB exatos passam; um byte a mais é recusado', () => {
    expect(excedeLimiteDeEnvio(2 * 1024 * 1024)).toBe(false)
    expect(excedeLimiteDeEnvio(2 * 1024 * 1024 + 1)).toBe(true)
  })

  it('só imagem entra', () => {
    expect(ehImagem('image/jpeg')).toBe(true)
    expect(ehImagem('image/heic')).toBe(true)
    expect(ehImagem('application/pdf')).toBe(false)
    expect(ehImagem('')).toBe(false)
  })
})
