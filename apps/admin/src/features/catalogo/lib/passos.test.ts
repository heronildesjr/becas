import { describe, expect, it } from 'vitest'
import { montarPassos } from './passos'

describe('montarPassos', () => {
  it('catálogo vazio: nenhum passo feito', () => {
    const passos = montarPassos({ grades: 0, tipos: 0, modelos: 0, variantes: 0, kits: 0 })
    expect(passos.map((p) => p.feito)).toEqual([false, false, false, false])
    expect(passos.map((p) => p.contagem)).toEqual([
      '0 grades',
      '0 tipos',
      '0 modelos e 0 variantes',
      '0 kits',
    ])
  })

  it('modelos e variantes só fecha com variante', () => {
    const base = { grades: 1, tipos: 1, modelos: 1, variantes: 0, kits: 0 }
    expect(montarPassos(base)[2]?.feito).toBe(false)
    expect(montarPassos({ ...base, variantes: 3 })[2]?.feito).toBe(true)
  })

  it('usa o singular com um registro', () => {
    const passos = montarPassos({ grades: 1, tipos: 1, modelos: 1, variantes: 1, kits: 1 })
    expect(passos.map((p) => p.contagem)).toEqual([
      '1 grade',
      '1 tipo',
      '1 modelo e 1 variante',
      '1 kit',
    ])
  })
})
