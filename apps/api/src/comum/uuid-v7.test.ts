import { describe, expect, it } from 'vitest'
import { uuidV7 } from './uuid-v7'

describe('uuidV7', () => {
  it('tem a forma de um UUID versão 7 com variante RFC', () => {
    expect(uuidV7()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    )
  })

  it('leva o instante nos 48 primeiros bits e ordena por tempo', () => {
    const antes = uuidV7(1_700_000_000_000)
    const depois = uuidV7(1_700_000_000_001)
    expect(antes.replace('-', '').slice(0, 12)).toBe(
      (1_700_000_000_000).toString(16).padStart(12, '0'),
    )
    expect(antes < depois).toBe(true)
  })

  it('não repete', () => {
    const ids = new Set(Array.from({ length: 1000 }, () => uuidV7()))
    expect(ids.size).toBe(1000)
  })
})
