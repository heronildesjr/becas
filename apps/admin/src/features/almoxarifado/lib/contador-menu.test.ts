import { describe, expect, it } from 'vitest'
import { SENTIDO_DO_CONTADOR, contagemCurta, nomeDoItemComContagem } from './contador-menu'

describe('contador do menu', () => {
  it('o nome acessível leva a contagem por extenso', () => {
    expect(nomeDoItemComContagem('Reavaliação', 0)).toBe('Reavaliação')
    expect(nomeDoItemComContagem('Reavaliação', 1)).toBe('Reavaliação, 1 pendente')
    expect(nomeDoItemComContagem('Reavaliação', 250)).toBe('Reavaliação, 250 pendentes')
  })

  it('alertas dizem o que contam, não "pendentes"', () => {
    expect(nomeDoItemComContagem('Alertas', 4, SENTIDO_DO_CONTADOR.alertas)).toBe(
      'Alertas, 4 abaixo do mínimo',
    )
  })

  it('acima de 99 mostra 99+', () => {
    expect(contagemCurta(7)).toBe('7')
    expect(contagemCurta(99)).toBe('99')
    expect(contagemCurta(100)).toBe('99+')
  })
})
