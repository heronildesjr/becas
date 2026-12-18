import { describe, expect, it } from 'vitest'
import { agruparErros, csvDeErros, descreverLinhas, rotuloDaColuna } from './previa-erros'

const erro = (numero: number, coluna: string, mensagem: string) => ({
  numero,
  situacao: 'erro' as const,
  erros: [{ coluna, mensagem }],
})

describe('rotuloDaColuna', () => {
  it('traduz a chave técnica e deixa passar o que não conhece', () => {
    expect(rotuloDaColuna('condicao')).toBe('Condição')
    expect(rotuloDaColuna('xyz')).toBe('xyz')
  })
})

describe('agruparErros', () => {
  it('junta o mesmo erro de várias linhas e ignora linhas prontas', () => {
    const grupos = agruparErros([
      erro(2, 'local', 'Local não existe'),
      { numero: 3, situacao: 'ok', erros: [] },
      erro(4, 'local', 'Local não existe'),
      erro(5, 'condicao', 'Condição não reconhecida'),
    ])
    expect(grupos).toEqual([
      { coluna: 'local', rotulo: 'Local', mensagem: 'Local não existe', linhas: [2, 4] },
      {
        coluna: 'condicao',
        rotulo: 'Condição',
        mensagem: 'Condição não reconhecida',
        linhas: [5],
      },
    ])
  })
})

describe('descreverLinhas', () => {
  it('uma linha, poucas e muitas', () => {
    expect(descreverLinhas([7])).toBe('Linha 7')
    expect(descreverLinhas([2, 4])).toBe('2 linhas: 2, 4')
    expect(descreverLinhas([2, 3, 4, 5, 6, 7, 8, 9])).toBe('8 linhas: 2, 3, 4, 5, 6, 7 e mais 2')
  })
})

describe('csvDeErros', () => {
  it('uma linha por erro, com rótulo humano e aspas escapadas', () => {
    expect(csvDeErros([erro(2, 'local', 'O local "X" não existe'), erro(3, 'cor', '=cmd')])).toBe(
      'Linha;Coluna;Problema\r\n2;"Local";"O local ""X"" não existe"\r\n3;"Cor";"\'=cmd"\r\n',
    )
  })
})
