import { describe, expect, it } from 'vitest'
import { formatarDataCivil } from './datas'

describe('formatarDataCivil', () => {
  it('troca a ordem sem mexer no dia', () => {
    expect(formatarDataCivil('2026-12-01')).toBe('01/12/2026')
    expect(formatarDataCivil('2027-01-31')).toBe('31/01/2027')
  })

  it('valor ausente ou fora do formato vira hífen', () => {
    expect(formatarDataCivil(null)).toBe('-')
    expect(formatarDataCivil(undefined)).toBe('-')
    expect(formatarDataCivil('')).toBe('-')
    expect(formatarDataCivil('2026-12-01T10:00:00Z')).toBe('-')
  })
})
