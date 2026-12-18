import { describe, expect, it } from 'vitest'
import {
  diasDoPeriodo,
  diferencaEmDias,
  periodoDeBloqueio,
  periodosSeCruzam,
  somarDias,
} from './periodo'

describe('período de bloqueio (RN-02)', () => {
  it('soma a preparação antes e a higienização depois, dias inclusivos', () => {
    expect(periodoDeBloqueio('2027-02-10', '2027-02-12', 1, 2)).toEqual({
      inicio: '2027-02-09',
      fim: '2027-02-14',
    })
  })

  it('retirada e devolução no mesmo dia, sem buffers, bloqueiam só aquele dia', () => {
    expect(periodoDeBloqueio('2027-02-10', '2027-02-10', 0, 0)).toEqual({
      inicio: '2027-02-10',
      fim: '2027-02-10',
    })
  })

  it('atravessa fim de mês e o 29 de fevereiro do ano bissexto', () => {
    expect(periodoDeBloqueio('2028-03-01', '2028-03-31', 1, 2)).toEqual({
      inicio: '2028-02-29',
      fim: '2028-04-02',
    })
    expect(periodoDeBloqueio('2027-03-01', '2027-12-31', 1, 1)).toEqual({
      inicio: '2027-02-28',
      fim: '2028-01-01',
    })
  })

  it('recusa devolução antes da retirada e buffer negativo', () => {
    expect(() => periodoDeBloqueio('2027-02-10', '2027-02-09', 1, 2)).toThrow(RangeError)
    expect(() => periodoDeBloqueio('2027-02-10', '2027-02-12', -1, 2)).toThrow(RangeError)
  })
})

describe('aritmética de datas', () => {
  it('soma e subtrai dias', () => {
    expect(somarDias('2027-12-31', 1)).toBe('2028-01-01')
    expect(somarDias('2027-01-01', -1)).toBe('2026-12-31')
    expect(diferencaEmDias('2027-02-09', '2027-02-14')).toBe(5)
    expect(diferencaEmDias('2027-02-14', '2027-02-09')).toBe(-5)
  })

  it('lista os dias do período, inclusive as pontas', () => {
    expect(diasDoPeriodo('2027-02-27', '2027-03-02')).toEqual([
      '2027-02-27',
      '2027-02-28',
      '2027-03-01',
      '2027-03-02',
    ])
    expect(diasDoPeriodo('2027-02-10', '2027-02-09')).toEqual([])
  })

  it('períodos adjacentes não se cruzam; um dia em comum já cruza', () => {
    const a = { inicio: '2027-02-09', fim: '2027-02-14' }
    expect(periodosSeCruzam(a, { inicio: '2027-02-15', fim: '2027-02-20' })).toBe(false)
    expect(periodosSeCruzam(a, { inicio: '2027-02-14', fim: '2027-02-20' })).toBe(true)
    expect(periodosSeCruzam(a, { inicio: '2027-02-01', fim: '2027-02-09' })).toBe(true)
  })
})
