import { describe, expect, it } from 'vitest'
import { aptasParaMinimo, faltaParaMinimo, situacaoDoMinimo } from './alertas'

describe('aptasParaMinimo', () => {
  it('conta pela mínima do tipo, no acervo e agora', () => {
    const linhas = [
      { condicao: 'NOVA', status: 'DISPONIVEL', qtd: 3 },
      { condicao: 'USADA', status: 'EM_USO', qtd: 2 },
      { condicao: 'SEMINOVA', status: 'HIGIENIZACAO', qtd: 1 },
      { condicao: 'SEMINOVA', status: 'SEPARADA', qtd: 1 },
      // Desgastada não atende a mínima USADA.
      { condicao: 'DESGASTADA', status: 'DISPONIVEL', qtd: 4 },
      // Manutenção, extraviada e baixada nunca contam.
      { condicao: 'NOVA', status: 'MANUTENCAO', qtd: 5 },
      { condicao: 'NOVA', status: 'EXTRAVIADA', qtd: 1 },
      { condicao: 'NOVA', status: 'BAIXADA', qtd: 1 },
    ] as const
    expect(aptasParaMinimo(linhas, 'USADA')).toEqual({ aptasAcervo: 7, aptasAgora: 3 })
    expect(aptasParaMinimo(linhas, 'DESGASTADA')).toEqual({ aptasAcervo: 11, aptasAgora: 7 })
  })

  it('sem linhas, zero', () => {
    expect(aptasParaMinimo([], 'USADA')).toEqual({ aptasAcervo: 0, aptasAgora: 0 })
  })
})

describe('situacaoDoMinimo', () => {
  it('zerado, abaixo e ok', () => {
    expect(situacaoDoMinimo(0, 5)).toBe('ZERADO')
    expect(situacaoDoMinimo(4, 5)).toBe('ABAIXO')
    expect(situacaoDoMinimo(5, 5)).toBe('OK')
    expect(situacaoDoMinimo(9, 5)).toBe('OK')
  })

  it('mínimo zero nunca alerta', () => {
    expect(situacaoDoMinimo(0, 0)).toBe('OK')
  })

  it('falta para o mínimo nunca é negativa', () => {
    expect(faltaParaMinimo(2, 5)).toBe(3)
    expect(faltaParaMinimo(7, 5)).toBe(0)
  })
})
