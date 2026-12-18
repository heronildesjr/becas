import { describe, expect, it } from 'vitest'
import { coresUnicas } from './cores'

describe('coresUnicas', () => {
  it('tira a repetição pela chave de texto e mantém a primeira grafia', () => {
    expect(coresUnicas(['Azul royal', 'azul  ROYAL', 'Preto', 'Azul Royal', 'preto'])).toEqual([
      'Azul royal',
      'Preto',
    ])
  })

  it('ignora cor vazia', () => {
    expect(coresUnicas(['', '  ', 'Verde'])).toEqual(['Verde'])
  })
})
