import { describe, expect, it } from 'vitest'
import {
  formatarDia,
  formatarPercentual,
  mesesDaUrl,
  opcoesDeMeses,
  primeirasLinhas,
  textoDoPeriodo,
} from './apresentacao-painel'

describe('apresentação do painel', () => {
  it('período escrito sem mudar o dia pelo fuso', () => {
    expect(formatarDia('2026-01-01')).toBe('01/01/2026')
    expect(textoDoPeriodo(null)).toBe('Situação de agora')
    expect(textoDoPeriodo({ de: '2026-06-18', ate: '2026-12-18' })).toBe(
      'De 18/06/2026 a 18/12/2026',
    )
  })

  it('percentual com uma casa e vírgula', () => {
    expect(formatarPercentual(97.54)).toBe('97,5%')
    expect(formatarPercentual(100)).toBe('100,0%')
  })

  it('meses da URL: só inteiros de 1 a 36, senão o padrão', () => {
    expect(mesesDaUrl('12', 6)).toBe(12)
    expect(mesesDaUrl(null, 6)).toBe(6)
    expect(mesesDaUrl('0', 6)).toBe(6)
    expect(mesesDaUrl('37', 6)).toBe(6)
    expect(mesesDaUrl('2.5', 6)).toBe(6)
  })

  it('opções de meses incluem o valor da URL fora da lista', () => {
    expect(opcoesDeMeses(6)[0]).toEqual({ value: '1', label: 'Último mês' })
    expect(opcoesDeMeses(9).map((o) => o.value)).toEqual(['1', '3', '6', '9', '12', '24', '36'])
  })

  it('listas longas cortadas em 50 com aviso', () => {
    const linhas = Array.from({ length: 60 }, (_, i) => i)
    const { visiveis, aviso } = primeirasLinhas(linhas)
    expect(visiveis).toHaveLength(50)
    expect(aviso).toBe('Mostrando 50 de 60. O CSV traz todas.')
    expect(primeirasLinhas([1]).aviso).toBeNull()
  })
})
