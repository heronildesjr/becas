import { describe, expect, it } from 'vitest'
import { codigoDaBusca } from './busca-codigo'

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
