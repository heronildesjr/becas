import { describe, expect, it } from 'vitest'
import { hojeNoFuso } from '../comum/data'
import { somarDias } from './periodo'
import { consultaDisponibilidadeSchema, itensReservaSchema, problemasDasDatas } from './schemas'

describe('datas da reserva (D-131)', () => {
  const hoje = '2027-01-10'

  it('aceita de hoje até 730 dias à frente e até 90 dias de duração', () => {
    expect(problemasDasDatas({ retirada: hoje, devolucao: hoje }, hoje)).toEqual([])
    expect(
      problemasDasDatas({ retirada: somarDias(hoje, 730), devolucao: somarDias(hoje, 820) }, hoje),
    ).toEqual([])
  })

  it('recusa retirada no passado ou longe demais, devolução antes ou longe da retirada', () => {
    expect(problemasDasDatas({ retirada: '2027-01-09', devolucao: hoje }, hoje)).toEqual([
      { path: 'retirada', message: 'A retirada não pode ser antes de hoje' },
    ])
    expect(
      problemasDasDatas(
        { retirada: somarDias(hoje, 731), devolucao: somarDias(hoje, 731) },
        hoje,
      )[0]?.path,
    ).toBe('retirada')
    expect(problemasDasDatas({ retirada: '2027-01-12', devolucao: '2027-01-11' }, hoje)).toEqual([
      { path: 'devolucao', message: 'A devolução não pode ser antes da retirada' },
    ])
    expect(
      problemasDasDatas({ retirada: hoje, devolucao: somarDias(hoje, 91) }, hoje)[0]?.path,
    ).toBe('devolucao')
  })

  it('a consulta valida variante, datas e condição mínima', () => {
    const amanha = somarDias(hojeNoFuso(), 1)
    const base = {
      varianteId: '0193e2b5-7c4a-7d2e-9a1b-3c4d5e6f7a8b',
      retirada: amanha,
      devolucao: amanha,
    }
    expect(consultaDisponibilidadeSchema.safeParse(base).success).toBe(true)
    expect(consultaDisponibilidadeSchema.safeParse({ ...base, varianteId: 'x' }).success).toBe(
      false,
    )
    expect(
      consultaDisponibilidadeSchema.safeParse({ ...base, retirada: '2027-02-30' }).success,
    ).toBe(false)
    expect(
      consultaDisponibilidadeSchema.safeParse({ ...base, condicaoMinima: 'INSERVIVEL' }).success,
    ).toBe(false)
  })

  it('a reserva exige pelo menos um item e quantidade inteira positiva', () => {
    const amanha = somarDias(hojeNoFuso(), 1)
    const item = {
      varianteId: '0193e2b5-7c4a-7d2e-9a1b-3c4d5e6f7a8b',
      qtd: 1,
      retirada: amanha,
      devolucao: amanha,
    }
    expect(itensReservaSchema.safeParse([item]).success).toBe(true)
    expect(itensReservaSchema.safeParse([]).success).toBe(false)
    expect(itensReservaSchema.safeParse([{ ...item, qtd: 0 }]).success).toBe(false)
    expect(itensReservaSchema.safeParse([{ ...item, qtd: 1.5 }]).success).toBe(false)
  })
})
