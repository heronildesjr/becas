import { describe, expect, it } from 'vitest'
import { chaveTexto, normalizarEspacos, textoOpcionalSchema, textoSchema } from './texto'

describe('normalizarEspacos', () => {
  it('apara e colapsa espaços internos', () => {
    expect(normalizarEspacos('  Azul   royal \t')).toBe('Azul royal')
  })
})

describe('chaveTexto', () => {
  it('ignora acento, caixa e espaços repetidos', () => {
    expect(chaveTexto('Único')).toBe('unico')
    expect(chaveTexto('  Azul   ROYAL ')).toBe(chaveTexto('azul royal'))
    expect(chaveTexto('Jabô de renda')).toBe('jabo de renda')
  })

  it('mantém textos diferentes com chaves diferentes', () => {
    expect(chaveTexto('Beca')).not.toBe(chaveTexto('Becas'))
  })
})

describe('textoSchema', () => {
  const schema = textoSchema({ min: 2, max: 5, vazio: 'curto', longo: 'longo' })

  it('normaliza e valida os limites', () => {
    expect(schema.parse('  ab   c ')).toBe('ab c')
    expect(schema.safeParse('  a ').error?.issues[0]?.message).toBe('curto')
    expect(schema.safeParse('abcdef').error?.issues[0]?.message).toBe('longo')
  })
})

describe('textoOpcionalSchema', () => {
  const schema = textoOpcionalSchema(5, 'longo')

  it('transforma vazio em null e preserva null', () => {
    expect(schema.parse('   ')).toBeNull()
    expect(schema.parse(null)).toBeNull()
    expect(schema.parse(' ab ')).toBe('ab')
    expect(schema.safeParse('abcdef').success).toBe(false)
  })
})
