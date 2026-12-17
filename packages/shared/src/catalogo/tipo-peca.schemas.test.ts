import { describe, expect, it } from 'vitest'
import { atualizarTipoPecaSchema, criarTipoPecaSchema, regrasTipoPeca } from './tipo-peca.schemas'

const base = {
  nome: 'Beca',
  rastreio: 'UNITARIO' as const,
  gradeId: '0199b4a0-0000-7000-8000-000000000001',
  condicaoMinLocacao: 'USADA' as const,
  limiaresReavaliacao: [10, 25],
  prepDias: 1,
  higienizacaoDias: 2,
}

function erro(parcial: Record<string, unknown>) {
  return criarTipoPecaSchema.safeParse({ ...base, ...parcial })
}

describe('criarTipoPecaSchema', () => {
  it('aceita o tipo padrão e a lista vazia', () => {
    expect(erro({}).success).toBe(true)
    expect(erro({ rastreio: 'QUANTIDADE', limiaresReavaliacao: [] }).success).toBe(true)
  })

  it.each([
    ['fora de ordem', [25, 10]],
    ['repetidos', [10, 10]],
    ['zero', [0]],
    ['seis valores', [1, 2, 3, 4, 5, 6]],
  ])('rejeita limiares %s', (_nome, limiares) => {
    expect(erro({ limiaresReavaliacao: limiares }).success).toBe(false)
  })

  it('rejeita limiar em tipo por quantidade', () => {
    const r = erro({ rastreio: 'QUANTIDADE' })
    expect(r.success).toBe(false)
    expect(r.error?.issues[0]?.path).toEqual(['limiaresReavaliacao'])
  })

  it('rejeita inservível como condição mínima', () => {
    expect(erro({ condicaoMinLocacao: 'INSERVIVEL' }).success).toBe(false)
  })

  it('limita os dias de preparação e higienização', () => {
    expect(erro({ prepDias: 31 }).success).toBe(false)
    expect(erro({ prepDias: -1 }).success).toBe(false)
    expect(erro({ higienizacaoDias: 61 }).success).toBe(false)
    expect(erro({ prepDias: 0, higienizacaoDias: 60 }).success).toBe(true)
  })
})

describe('atualizarTipoPecaSchema e regrasTipoPeca', () => {
  it('aceita parcial sem o refine entre campos', () => {
    expect(atualizarTipoPecaSchema.safeParse({ rastreio: 'QUANTIDADE' }).success).toBe(true)
  })

  it('regrasTipoPeca devolve os problemas após a mescla', () => {
    expect(regrasTipoPeca({ rastreio: 'QUANTIDADE', limiaresReavaliacao: [10] })).toHaveLength(1)
    expect(regrasTipoPeca({ rastreio: 'UNITARIO', limiaresReavaliacao: [10, 25] })).toEqual([])
  })
})
