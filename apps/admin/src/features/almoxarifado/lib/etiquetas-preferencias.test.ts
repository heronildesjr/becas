import { describe, expect, it } from 'vitest'
import {
  PREFERENCIAS_PADRAO,
  comDeslocamento,
  deslocamentoDoModelo,
  interpretarPreferencias,
} from './etiquetas-preferencias'

describe('interpretarPreferencias', () => {
  it('sem nada guardado, o padrão', () => {
    expect(interpretarPreferencias(null)).toEqual(PREFERENCIAS_PADRAO)
  })

  it('texto quebrado ou de outro formato volta ao padrão', () => {
    expect(interpretarPreferencias('{')).toEqual(PREFERENCIAS_PADRAO)
    expect(interpretarPreferencias('[1,2]')).toEqual(PREFERENCIAS_PADRAO)
    expect(interpretarPreferencias('"x"')).toEqual(PREFERENCIAS_PADRAO)
  })

  it('lê o que é válido e descarta o resto, campo por campo', () => {
    const texto = JSON.stringify({
      modelo: 'A4_33',
      barras: 'sim',
      calibracao: {
        A4_33: { xMm: 1.26, yMm: -50 },
        A4_99: { xMm: 1, yMm: 1 },
        A4_21: { xMm: 'a', yMm: 0 },
      },
    })
    expect(interpretarPreferencias(texto)).toEqual({
      modelo: 'A4_33',
      barras: true,
      calibracao: { A4_33: { xMm: 1.3, yMm: -10 } },
    })
  })
})

describe('calibração por modelo', () => {
  it('cada modelo guarda a sua e o zero sai do registro', () => {
    const a = comDeslocamento(PREFERENCIAS_PADRAO, 'A4_21', { xMm: 1, yMm: 2 })
    const b = comDeslocamento(a, 'A4_33', { xMm: -1, yMm: 0 })
    expect(deslocamentoDoModelo(b, 'A4_21')).toEqual({ xMm: 1, yMm: 2 })
    expect(deslocamentoDoModelo(b, 'A4_33')).toEqual({ xMm: -1, yMm: 0 })
    expect(deslocamentoDoModelo(b, 'ROLO')).toEqual({ xMm: 0, yMm: 0 })
    const c = comDeslocamento(b, 'A4_21', { xMm: 0, yMm: 0 })
    expect(c.calibracao).toEqual({ A4_33: { xMm: -1, yMm: 0 } })
  })

  it('não altera o objeto original', () => {
    const original = comDeslocamento(PREFERENCIAS_PADRAO, 'A4_21', { xMm: 1, yMm: 1 })
    comDeslocamento(original, 'A4_21', { xMm: 5, yMm: 5 })
    expect(original.calibracao.A4_21).toEqual({ xMm: 1, yMm: 1 })
  })
})
