import { describe, expect, it } from 'vitest'
import {
  condicaoAtende,
  condicaoMinimaEfetiva,
  condicoesAPartirDe,
  indiceCondicao,
  maisExigente,
} from './condicao'
import { CONDICOES, CONDICOES_MINIMAS, condicaoMinimaSchema, REGRAS_COR, RASTREIOS } from './enums'

describe('enums do catálogo', () => {
  it('declara as condições da melhor para a pior', () => {
    expect(CONDICOES).toEqual(['NOVA', 'SEMINOVA', 'USADA', 'DESGASTADA', 'INSERVIVEL'])
    expect(RASTREIOS).toEqual(['UNITARIO', 'QUANTIDADE'])
    expect(REGRAS_COR).toEqual(['FIXA', 'POR_TURMA'])
  })

  it('não aceita inservível como mínima', () => {
    expect(CONDICOES_MINIMAS).not.toContain('INSERVIVEL')
    expect(condicaoMinimaSchema.safeParse('INSERVIVEL').success).toBe(false)
    expect(condicaoMinimaSchema.safeParse('DESGASTADA').success).toBe(true)
  })
})

describe('condição', () => {
  it('ordena por índice', () => {
    expect(indiceCondicao('NOVA')).toBe(0)
    expect(indiceCondicao('INSERVIVEL')).toBe(4)
  })

  it('atende quando é igual ou melhor que a mínima', () => {
    expect(condicaoAtende('NOVA', 'USADA')).toBe(true)
    expect(condicaoAtende('USADA', 'USADA')).toBe(true)
    expect(condicaoAtende('DESGASTADA', 'USADA')).toBe(false)
  })

  it('escolhe a mais exigente', () => {
    expect(maisExigente('USADA', 'SEMINOVA')).toBe('SEMINOVA')
    expect(maisExigente('NOVA', 'USADA')).toBe('NOVA')
  })

  it('calcula a mínima efetiva do item', () => {
    expect(condicaoMinimaEfetiva(null, 'USADA')).toBe('USADA')
    expect(condicaoMinimaEfetiva('SEMINOVA', 'USADA')).toBe('SEMINOVA')
    expect(condicaoMinimaEfetiva('DESGASTADA', 'USADA')).toBe('USADA')
  })

  it('lista as opções a partir da mínima do tipo', () => {
    expect(condicoesAPartirDe('USADA')).toEqual(['NOVA', 'SEMINOVA', 'USADA'])
    expect(condicoesAPartirDe('NOVA')).toEqual(['NOVA'])
  })
})
