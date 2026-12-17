import { describe, expect, it } from 'vitest'
import { descreverLimiares, formatarLimiares, lerLimiares } from './limiares'

describe('lerLimiares', () => {
  it('"10, 25" vira [10, 25]', () => {
    expect(lerLimiares('10, 25')).toEqual({ ok: true, valores: [10, 25] })
  })

  it('vazio e só espaços viram lista vazia', () => {
    expect(lerLimiares('')).toEqual({ ok: true, valores: [] })
    expect(lerLimiares('   ')).toEqual({ ok: true, valores: [] })
  })

  it('ignora vírgula sobrando', () => {
    expect(lerLimiares('10,,25,')).toEqual({ ok: true, valores: [10, 25] })
  })

  it('"10,abc" acusa erro citando o trecho', () => {
    const r = lerLimiares('10,abc')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.erro).toContain('abc')
  })

  it('decimal e negativo são recusados', () => {
    expect(lerLimiares('1.5').ok).toBe(false)
    expect(lerLimiares('-3').ok).toBe(false)
  })
})

describe('formatarLimiares e descreverLimiares', () => {
  it('ida e volta do texto', () => {
    expect(formatarLimiares([10, 25])).toBe('10, 25')
    expect(formatarLimiares([])).toBe('')
  })

  it('descreve em português', () => {
    expect(descreverLimiares([])).toBe('-')
    expect(descreverLimiares([1])).toBe('1 uso')
    expect(descreverLimiares([10, 25])).toBe('10 e 25 usos')
    expect(descreverLimiares([10, 25, 50])).toBe('10, 25 e 50 usos')
  })
})
