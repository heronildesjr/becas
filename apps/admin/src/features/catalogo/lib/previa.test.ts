import { describe, expect, it } from 'vitest'
import { frasePrevia, pluralizar } from './previa'

describe('frasePrevia', () => {
  it('descreve criadas e existentes', () => {
    expect(frasePrevia({ novas: 12, existentes: 3 })).toBe(
      'Serão criadas 12 variantes. 3 já existem e ficam como estão.',
    )
  })

  it('singular e sem existentes', () => {
    expect(frasePrevia({ novas: 1, existentes: 0 })).toBe('Será criada 1 variante.')
    expect(frasePrevia({ novas: 4, existentes: 1 })).toBe(
      'Serão criadas 4 variantes. 1 já existe e fica como está.',
    )
  })

  it('nada novo', () => {
    expect(frasePrevia({ novas: 0, existentes: 2 })).toBe(
      'Nenhuma variante nova será criada. 2 já existem e ficam como estão.',
    )
  })
})

describe('pluralizar', () => {
  it('escolhe singular ou plural', () => {
    expect(pluralizar(1, 'variante criada', 'variantes criadas')).toBe('1 variante criada')
    expect(pluralizar(12, 'variante criada', 'variantes criadas')).toBe('12 variantes criadas')
  })
})
