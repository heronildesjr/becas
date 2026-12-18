import { describe, expect, it } from 'vitest'
import type { Condicao } from '@becas/shared'
import { condicoesPresentes, paramsDeSaldos, saldosFiltrados } from './filtros-saldos'

describe('paramsDeSaldos', () => {
  it('só com saldo vem ligado sem nada na URL', () => {
    expect(paramsDeSaldos({})).toEqual({ comSaldo: true })
  })

  it('o valor false na URL desliga o filtro', () => {
    expect(paramsDeSaldos({ comSaldo: 'false' })).toEqual({ comSaldo: false })
  })

  it('leva só os filtros com valor', () => {
    expect(paramsDeSaldos({ tipoPecaId: 'a', localId: '' })).toEqual({
      comSaldo: true,
      tipoPecaId: 'a',
    })
  })
})

describe('saldosFiltrados', () => {
  it('o padrão não conta como filtro; busca, tipo, local e desligar o saldo contam', () => {
    expect(saldosFiltrados({}, '')).toBe(false)
    expect(saldosFiltrados({}, 'capelo')).toBe(true)
    expect(saldosFiltrados({ tipoPecaId: 'a' }, '')).toBe(true)
    expect(saldosFiltrados({ comSaldo: 'false' }, '')).toBe(true)
  })
})

const porCondicao = (parcial: Partial<Record<Condicao, number>>): Record<Condicao, number> => ({
  NOVA: 0,
  SEMINOVA: 0,
  USADA: 0,
  DESGASTADA: 0,
  INSERVIVEL: 0,
  ...parcial,
})

describe('condicoesPresentes', () => {
  it('mantém a ordem da escala e some com a condição sem peça', () => {
    expect(
      condicoesPresentes([
        { porCondicao: porCondicao({ USADA: 3 }) },
        { porCondicao: porCondicao({ NOVA: 2, DESGASTADA: 1 }) },
      ]),
    ).toEqual(['NOVA', 'USADA', 'DESGASTADA'])
    expect(condicoesPresentes([])).toEqual([])
  })
})
