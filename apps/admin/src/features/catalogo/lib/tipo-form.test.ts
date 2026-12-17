import { describe, expect, it } from 'vitest'
import { tipoFormParaApi, tipoFormSchema, valoresIniciaisDoTipo } from './tipo-form'

const GRADE = '0194f4a0-0000-7000-8000-000000000001'

function base(sobrescrever: Partial<ReturnType<typeof valoresIniciaisDoTipo>> = {}) {
  return { ...valoresIniciaisDoTipo(null, { gradeId: GRADE }), nome: 'Beca', ...sobrescrever }
}

describe('tipoFormSchema', () => {
  it('aceita o padrão do tipo unitário', () => {
    expect(tipoFormSchema.safeParse(base()).success).toBe(true)
  })

  it('recusa limiares fora de ordem no campo de texto', () => {
    const r = tipoFormSchema.safeParse(base({ limiaresTexto: '25, 10' }))
    expect(r.success).toBe(false)
    if (!r.success) expect(r.error.issues[0]?.path).toEqual(['limiaresTexto'])
  })

  it('recusa texto que não é número', () => {
    expect(tipoFormSchema.safeParse(base({ limiaresTexto: '10,abc' })).success).toBe(false)
  })

  it('recusa limiares em tipo por quantidade', () => {
    expect(
      tipoFormSchema.safeParse(base({ rastreio: 'QUANTIDADE', limiaresTexto: '10' })).success,
    ).toBe(false)
    expect(
      tipoFormSchema.safeParse(base({ rastreio: 'QUANTIDADE', limiaresTexto: '' })).success,
    ).toBe(true)
  })
})

describe('tipoFormParaApi', () => {
  it('converte o texto em lista', () => {
    expect(tipoFormParaApi(base()).limiaresReavaliacao).toEqual([10, 25])
  })

  it('tipo por quantidade sempre vai sem limiares', () => {
    expect(
      tipoFormParaApi(base({ rastreio: 'QUANTIDADE', limiaresTexto: '10' })).limiaresReavaliacao,
    ).toEqual([])
  })
})
