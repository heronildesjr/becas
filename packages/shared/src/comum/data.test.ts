import { describe, expect, it } from 'vitest'
import { dataSchema, hojeNoFuso } from './data'

describe('dataSchema', () => {
  it('aceita datas que existem', () => {
    expect(dataSchema.safeParse('2027-01-12').success).toBe(true)
    expect(dataSchema.safeParse('2028-02-29').success).toBe(true)
  })

  it('recusa datas que não existem e formatos errados', () => {
    expect(dataSchema.safeParse('2027-02-29').success).toBe(false)
    expect(dataSchema.safeParse('2027-13-01').success).toBe(false)
    expect(dataSchema.safeParse('2027-00-10').success).toBe(false)
    expect(dataSchema.safeParse('12/01/2027').success).toBe(false)
    expect(dataSchema.safeParse('2027-1-5').success).toBe(false)
    expect(dataSchema.safeParse('').success).toBe(false)
  })
})

describe('hojeNoFuso', () => {
  it('usa o fuso do negócio (UTC-3), não o UTC', () => {
    expect(hojeNoFuso(new Date('2027-01-12T02:30:00Z'))).toBe('2027-01-11')
    expect(hojeNoFuso(new Date('2027-01-12T03:00:00Z'))).toBe('2027-01-12')
    expect(hojeNoFuso(new Date('2027-01-12T23:59:00Z'))).toBe('2027-01-12')
  })

  it('devolve uma data válida sem argumento', () => {
    expect(dataSchema.safeParse(hojeNoFuso()).success).toBe(true)
  })
})
