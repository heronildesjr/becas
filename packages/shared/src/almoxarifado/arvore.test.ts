import { describe, expect, it } from 'vitest'
import {
  PROFUNDIDADE_MAXIMA_LOCAL,
  caminhoDoLocal,
  criariaCiclo,
  descendentes,
  nivel,
  rotuloCaminho,
  type NoLocal,
} from './arvore'

const LOCAIS: NoLocal[] = [
  { id: 'sala', paiId: null, nome: 'Sala do acervo' },
  { id: 'arara-a', paiId: 'sala', nome: 'Arara A' },
  { id: 'arara-b', paiId: 'sala', nome: 'Arara B' },
  { id: 'prat-1', paiId: 'arara-a', nome: 'Prateleira 1' },
  { id: 'caixa-9', paiId: 'prat-1', nome: 'Caixa 9' },
  { id: 'deposito', paiId: null, nome: 'Depósito' },
]
const MAPA = new Map(LOCAIS.map((l) => [l.id, l]))

describe('caminhoDoLocal e rotuloCaminho', () => {
  it('lista os nomes da raiz até o local', () => {
    expect(caminhoDoLocal('caixa-9', MAPA)).toEqual([
      'Sala do acervo',
      'Arara A',
      'Prateleira 1',
      'Caixa 9',
    ])
    expect(caminhoDoLocal('sala', MAPA)).toEqual(['Sala do acervo'])
    expect(caminhoDoLocal('inexistente', MAPA)).toEqual([])
  })

  it('monta o rótulo com separador', () => {
    expect(rotuloCaminho(caminhoDoLocal('arara-a', MAPA))).toBe('Sala do acervo > Arara A')
    expect(rotuloCaminho([])).toBe('')
  })

  it('não trava com laço nos dados', () => {
    const laco = new Map<string, NoLocal>([
      ['a', { id: 'a', paiId: 'b', nome: 'A' }],
      ['b', { id: 'b', paiId: 'a', nome: 'B' }],
    ])
    expect(caminhoDoLocal('a', laco)).toEqual(['B', 'A'])
  })
})

describe('descendentes', () => {
  it('inclui o próprio local e todo o ramo', () => {
    expect(descendentes('sala', LOCAIS).sort()).toEqual(
      ['arara-a', 'arara-b', 'caixa-9', 'prat-1', 'sala'].sort(),
    )
    expect(descendentes('arara-a', LOCAIS)[0]).toBe('arara-a')
    expect(descendentes('arara-a', LOCAIS).sort()).toEqual(['arara-a', 'caixa-9', 'prat-1'])
  })

  it('folha devolve só ela mesma', () => {
    expect(descendentes('caixa-9', LOCAIS)).toEqual(['caixa-9'])
    expect(descendentes('deposito', LOCAIS)).toEqual(['deposito'])
  })
})

describe('criariaCiclo', () => {
  it('detecta pai dentro do próprio ramo e o próprio local', () => {
    expect(criariaCiclo('sala', 'caixa-9', LOCAIS)).toBe(true)
    expect(criariaCiclo('arara-a', 'prat-1', LOCAIS)).toBe(true)
    expect(criariaCiclo('arara-a', 'arara-a', LOCAIS)).toBe(true)
  })

  it('permite mover para fora do ramo ou para a raiz', () => {
    expect(criariaCiclo('arara-a', 'deposito', LOCAIS)).toBe(false)
    expect(criariaCiclo('caixa-9', 'arara-b', LOCAIS)).toBe(false)
    expect(criariaCiclo('arara-a', null, LOCAIS)).toBe(false)
  })
})

describe('nivel', () => {
  it('a raiz é 1', () => {
    expect(nivel('sala', MAPA)).toBe(1)
    expect(nivel('arara-a', MAPA)).toBe(2)
    expect(nivel('caixa-9', MAPA)).toBe(4)
    expect(nivel('inexistente', MAPA)).toBe(0)
  })

  it('a profundidade máxima é 5', () => {
    expect(PROFUNDIDADE_MAXIMA_LOCAL).toBe(5)
  })
})
