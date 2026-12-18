import { describe, expect, it } from 'vitest'
import {
  formatarDia,
  formatarPercentual,
  legendaDoValorDoAcervo,
  mesesDaUrl,
  opcoesDeMeses,
  primeirasLinhas,
  textoDaIdade,
  textoDoPeriodo,
  textoDoValorDaLinha,
} from './apresentacao-painel'

describe('apresentação do painel', () => {
  it('idade do lote: o deste mês não é "0 meses"', () => {
    expect(textoDaIdade(0)).toBe('Menos de 1 mês')
    expect(textoDaIdade(1)).toBe('1 mês')
    expect(textoDaIdade(7)).toBe('7 meses')
  })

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

  it('valor sem custo não vira zero (F3-PAINEL-02)', () => {
    expect(textoDoValorDaLinha({ pecas: 2, centavos: 0, pecasSemCusto: 2 })).toBe('sem custo')
    expect(textoDoValorDaLinha({ pecas: 3, centavos: 18000, pecasSemCusto: 1 })).toMatch(
      /^R\$\s180,00 \(1 sem custo\)$/,
    )
    expect(textoDoValorDaLinha({ pecas: 1, centavos: 500, pecasSemCusto: 0 })).toMatch(
      /^R\$\s5,00$/,
    )
    expect(legendaDoValorDoAcervo(162, 27)).toBe(
      '162 peças no acervo, pelo custo de entrada; 27 sem custo conhecido ficam fora',
    )
    expect(legendaDoValorDoAcervo(5, 0)).toBe('5 peças no acervo, pelo custo de entrada')
  })
})
