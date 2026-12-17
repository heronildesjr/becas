import { describe, expect, it } from 'vitest'
import { acoesAposMover, vizinhoDoRemovido } from './use-foco-em-lista'

describe('acoesAposMover', () => {
  it('tenta a mesma seta e depois a outra', () => {
    expect(acoesAposMover('descer')).toEqual(['descer', 'subir'])
    expect(acoesAposMover('subir')).toEqual(['subir', 'descer'])
  })
})

describe('vizinhoDoRemovido', () => {
  const ids = ['a', 'b', 'c']
  it('prefere o item seguinte', () => {
    expect(vizinhoDoRemovido(ids, 0)).toBe('b')
    expect(vizinhoDoRemovido(ids, 1)).toBe('c')
  })
  it('no fim da lista usa o anterior', () => {
    expect(vizinhoDoRemovido(ids, 2)).toBe('b')
  })
  it('lista de um item não tem vizinho', () => {
    expect(vizinhoDoRemovido(['a'], 0)).toBeUndefined()
  })
})
