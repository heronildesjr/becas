import { describe, expect, it } from 'vitest'
import { codigoDaBusca, codigoDoEnter } from './busca-codigo'

describe('codigoDaBusca', () => {
  it('aceita código legado, em minúsculas e com espaços nas pontas', () => {
    expect(codigoDaBusca(' ac-0412 ')).toBe('AC-0412')
  })
  it('recusa palavras sem dígito e textos com espaço no meio', () => {
    expect(codigoDaBusca('saldos')).toBeNull()
    expect(codigoDaBusca('beca tradicional 12')).toBeNull()
  })
  it('aceita código gerado válido e recusa o de dígito verificador errado', () => {
    expect(codigoDaBusca('B0000018')).toBe('B0000018')
    expect(codigoDaBusca('B0000019')).toBeNull()
  })
})

describe('codigoDoEnter', () => {
  const vazio = { temResultados: false, codigosAchados: [] as string[] }

  it('sem nada na lista, um texto com cara de código vira leitura', () => {
    expect(codigoDoEnter('ac-0412', vazio)).toBe('AC-0412')
    expect(codigoDoEnter('saldos', vazio)).toBeNull()
  })

  it('com resultado na lista, deixa o Enter para a seleção do cmdk', () => {
    const com = { temResultados: true, codigosAchados: [] as string[] }
    expect(codigoDoEnter('ac-0412', com)).toBeNull()
    expect(codigoDoEnter('beca2', com)).toBeNull()
  })

  it('código gerado completo vence a lista; legado só se for exatamente o de uma unidade achada', () => {
    expect(codigoDoEnter('B0000018', { temResultados: true, codigosAchados: [] })).toBe('B0000018')
    expect(codigoDoEnter('B0000019', { temResultados: true, codigosAchados: [] })).toBeNull()
    expect(codigoDoEnter(' ac-0412 ', { temResultados: true, codigosAchados: ['AC-0412'] })).toBe(
      'AC-0412',
    )
    expect(codigoDoEnter('ac-04', { temResultados: true, codigosAchados: ['AC-0412'] })).toBeNull()
  })
})
