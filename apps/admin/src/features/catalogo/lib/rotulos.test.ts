import { describe, expect, it } from 'vitest'
import { lerRotulos, resumirTamanhos } from './rotulos'

describe('lerRotulos', () => {
  it('separa por vírgula e apara espaços', () => {
    expect(lerRotulos(' PP ,  P,M ', [])).toEqual({ novos: ['PP', 'P', 'M'], repetidos: [] })
  })

  it('ignora vazios e repetidos, inclusive pela chave', () => {
    const r = lerRotulos('M, , m, Único, unico, G', ['g'])
    expect(r.novos).toEqual(['M', 'Único'])
    expect(r.repetidos).toEqual(['m', 'unico', 'G'])
  })
})

describe('resumirTamanhos', () => {
  it('lista todos até o limite', () => {
    expect(resumirTamanhos(['PP', 'P', 'M'])).toBe('PP · P · M')
  })

  it('trunca com o total acima do limite', () => {
    const rotulos = Array.from({ length: 12 }, (_, i) => String(50 + i))
    expect(resumirTamanhos(rotulos)).toBe(
      '50 · 51 · 52 · 53 · 54 · 55 · 56 · 57 · 58 · 59 · ... (12 no total)',
    )
  })

  it('lista vazia vira hífen', () => {
    expect(resumirTamanhos([])).toBe('-')
  })
})
