import { describe, expect, it } from 'vitest'
import {
  PREFIXO_CODIGO,
  codigoGeradoValido,
  codigoLegadoSchema,
  codigoSchema,
  digitoVerificador,
  ehFormatoReservado,
  gerarCodigo,
  normalizarCodigo,
} from './codigo'

describe('digitoVerificador', () => {
  it('confere com valores calculados à mão', () => {
    // 000001: 1 dobrado = 2; soma 2; dígito 8
    expect(digitoVerificador('000001')).toBe(8)
    // 000002: 2 dobrado = 4; soma 4; dígito 6
    expect(digitoVerificador('000002')).toBe(6)
    // 000005: 5 dobrado = 10, vira 1; soma 1; dígito 9
    expect(digitoVerificador('000005')).toBe(9)
    // 000012: 2 dobrado = 4, 1 simples; soma 5; dígito 5
    expect(digitoVerificador('000012')).toBe(5)
    // 999999: três dobrados valem 9 cada e três simples valem 9 cada; soma 54; dígito 6
    expect(digitoVerificador('999999')).toBe(6)
    // exemplo clássico de Luhn
    expect(digitoVerificador('7992739871')).toBe(3)
    // soma múltipla de 10 dá dígito 0
    expect(digitoVerificador('000000')).toBe(0)
  })
})

describe('gerarCodigo', () => {
  it('monta prefixo, 6 dígitos e dígito verificador', () => {
    expect(gerarCodigo(1)).toBe('B0000018')
    // 000018: 8 dobrado = 16, vira 7; 1 simples; soma 8; dígito 2
    expect(gerarCodigo(18)).toBe('B0000182')
    expect(gerarCodigo(999999)).toBe('B9999996')
  })

  it('cresce sozinho acima de 999999', () => {
    // 1000000: só o 1 da esquerda é dobrado (posição 7, ímpar da direita): 2; dígito 8
    expect(gerarCodigo(1_000_000)).toBe('B10000008')
    expect(gerarCodigo(1_000_000)).toHaveLength(9)
  })

  it('recusa número inválido', () => {
    expect(() => gerarCodigo(0)).toThrow(RangeError)
    expect(() => gerarCodigo(-3)).toThrow(RangeError)
    expect(() => gerarCodigo(1.5)).toThrow(RangeError)
  })

  it('todo código gerado é válido e tem formato reservado', () => {
    for (const numero of [1, 2, 17, 18, 999, 123456, 999999, 1_000_000, 12_345_678]) {
      const codigo = gerarCodigo(numero)
      expect(codigo.startsWith(PREFIXO_CODIGO)).toBe(true)
      expect(ehFormatoReservado(codigo)).toBe(true)
      expect(codigoGeradoValido(codigo)).toBe(true)
      expect(codigoSchema.safeParse(codigo).success).toBe(true)
    }
  })

  it('não repete código para números diferentes', () => {
    const codigos = new Set(Array.from({ length: 5000 }, (_, i) => gerarCodigo(i + 1)))
    expect(codigos.size).toBe(5000)
  })
})

describe('codigoGeradoValido', () => {
  it('recusa dígito trocado, em qualquer posição', () => {
    const codigo = gerarCodigo(18)
    for (let i = 1; i < codigo.length; i += 1) {
      const original = codigo[i] ?? ''
      for (const outro of '0123456789') {
        if (outro === original) continue
        const adulterado = `${codigo.slice(0, i)}${outro}${codigo.slice(i + 1)}`
        expect(codigoGeradoValido(adulterado), adulterado).toBe(false)
      }
    }
  })

  it('recusa dois dígitos vizinhos invertidos (exceto o par 0 e 9, limite conhecido do Luhn)', () => {
    for (let numero = 1; numero <= 3000; numero += 1) {
      const codigo = gerarCodigo(numero)
      for (let i = 1; i < codigo.length - 1; i += 1) {
        const a = codigo[i] ?? ''
        const b = codigo[i + 1] ?? ''
        if (a === b || (a === '0' && b === '9') || (a === '9' && b === '0')) continue
        const trocado = `${codigo.slice(0, i)}${b}${a}${codigo.slice(i + 2)}`
        expect(codigoGeradoValido(trocado), `${codigo} -> ${trocado}`).toBe(false)
      }
    }
  })

  it('recusa o que não tem formato reservado', () => {
    expect(codigoGeradoValido('AC-0412')).toBe(false)
    expect(codigoGeradoValido('B123')).toBe(false)
    expect(codigoGeradoValido('')).toBe(false)
    expect(codigoGeradoValido('b0000018')).toBe(false)
  })
})

describe('ehFormatoReservado', () => {
  it('é B seguido de 7 ou mais dígitos', () => {
    expect(ehFormatoReservado('B0000018')).toBe(true)
    expect(ehFormatoReservado('B1234567')).toBe(true)
    expect(ehFormatoReservado('B123456')).toBe(false)
    expect(ehFormatoReservado('B12A4567')).toBe(false)
    expect(ehFormatoReservado('AB1234567')).toBe(false)
  })
})

describe('normalizarCodigo', () => {
  it('apara e passa para maiúsculas', () => {
    expect(normalizarCodigo('  ac-0412 ')).toBe('AC-0412')
    expect(normalizarCodigo('b0000018')).toBe('B0000018')
  })

  it('fica com o último trecho de uma URL', () => {
    expect(normalizarCodigo('https://becas.example/u/b0000018')).toBe('B0000018')
    expect(normalizarCodigo('https://becas.example/u/B0000018/')).toBe('B0000018')
    expect(normalizarCodigo('https://becas.example/u/B0000018?origem=etiqueta#topo')).toBe(
      'B0000018',
    )
  })

  it('texto vazio continua vazio', () => {
    expect(normalizarCodigo('   ')).toBe('')
  })
})

describe('codigoSchema', () => {
  it('normaliza e valida o formato aceito', () => {
    expect(codigoSchema.parse(' ac-0412 ')).toBe('AC-0412')
    expect(codigoSchema.parse('https://x.test/u/b0000018')).toBe('B0000018')
    expect(codigoSchema.safeParse('AB').success).toBe(false)
    expect(codigoSchema.safeParse('-ABC').success).toBe(false)
    expect(codigoSchema.safeParse('A'.repeat(21)).success).toBe(false)
    expect(codigoSchema.safeParse('AC 0412').success).toBe(false)
    expect(codigoSchema.safeParse('AÇ-0412').success).toBe(false)
    expect(codigoSchema.safeParse('').success).toBe(false)
  })
})

describe('codigoLegadoSchema', () => {
  it('aceita código do acervo', () => {
    expect(codigoLegadoSchema.parse('ac-0412')).toBe('AC-0412')
    expect(codigoLegadoSchema.parse('B123')).toBe('B123')
  })

  it('recusa o formato reservado', () => {
    const r = codigoLegadoSchema.safeParse('B0000018')
    expect(r.success).toBe(false)
    expect(r.error?.issues[0]?.message).toBe('Formato reservado aos códigos gerados pelo sistema')
    expect(codigoLegadoSchema.safeParse('b1234567').success).toBe(false)
  })
})
