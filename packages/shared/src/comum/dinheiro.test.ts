import { describe, expect, it } from 'vitest'
import { centavosDeTexto, centavosSchema, formatarCentavos } from './dinheiro'

describe('centavosDeTexto', () => {
  it('lê os formatos aceitos', () => {
    expect(centavosDeTexto('85')).toBe(8500)
    expect(centavosDeTexto('85,5')).toBe(8550)
    expect(centavosDeTexto('85,00')).toBe(8500)
    expect(centavosDeTexto('1.250,00')).toBe(125000)
    expect(centavosDeTexto('85.50')).toBe(8550)
    expect(centavosDeTexto('1.250')).toBe(125000)
    expect(centavosDeTexto('R$ 12,50')).toBe(1250)
    expect(centavosDeTexto('0,05')).toBe(5)
  })

  it('vazio vira null', () => {
    expect(centavosDeTexto('')).toBeNull()
    expect(centavosDeTexto('   ')).toBeNull()
  })

  it('devolve undefined para o que não é valor', () => {
    expect(centavosDeTexto('abc')).toBeUndefined()
    expect(centavosDeTexto('85,555')).toBeUndefined()
    expect(centavosDeTexto('1,2,3')).toBeUndefined()
    expect(centavosDeTexto('-5')).toBeUndefined()
    expect(centavosDeTexto('85..5')).toBeUndefined()
    expect(centavosDeTexto('1.2.3')).toBeUndefined()
    expect(centavosDeTexto('2.000.000,00')).toBeUndefined()
  })
})

describe('formatarCentavos', () => {
  it('formata em reais', () => {
    expect(formatarCentavos(8550)).toBe('R$ 85,50')
    expect(formatarCentavos(125000)).toBe('R$ 1.250,00')
    expect(formatarCentavos(5)).toBe('R$ 0,05')
    expect(formatarCentavos(0)).toBe('R$ 0,00')
  })

  it('null vira hífen', () => {
    expect(formatarCentavos(null)).toBe('-')
  })

  it('ida e volta', () => {
    expect(centavosDeTexto(formatarCentavos(123456))).toBe(123456)
  })
})

describe('centavosSchema', () => {
  it('aceita inteiros no intervalo', () => {
    expect(centavosSchema.safeParse(0).success).toBe(true)
    expect(centavosSchema.safeParse(99_999_999).success).toBe(true)
    expect(centavosSchema.safeParse(-1).success).toBe(false)
    expect(centavosSchema.safeParse(1.5).success).toBe(false)
    expect(centavosSchema.safeParse(100_000_000).success).toBe(false)
    const naoNumero = centavosSchema.safeParse(Number.NaN)
    expect(naoNumero.success).toBe(false)
    expect(naoNumero.error?.issues[0]?.message).toBe('Informe um valor')
  })
})
