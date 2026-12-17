import { describe, expect, it } from 'vitest'
import {
  COLUNAS_CSV,
  MODELO_CSV,
  detectarSeparador,
  interpretarCabecalho,
  interpretarCondicao,
  interpretarQuantidade,
  normalizarCsv,
  separarCaminhoLocal,
} from './csv'

describe('detectarSeparador', () => {
  it('detecta ponto e vírgula, vírgula e tabulação', () => {
    expect(detectarSeparador('tipo;modelo;tamanho;cor')).toBe(';')
    expect(detectarSeparador('tipo,modelo,tamanho,cor')).toBe(',')
    expect(detectarSeparador('tipo\tmodelo\ttamanho\tcor')).toBe('\t')
  })

  it('ignora separador dentro de aspas e cai em ponto e vírgula sem separador', () => {
    expect(detectarSeparador('"tipo, da peça";modelo;cor')).toBe(';')
    expect(detectarSeparador('tipo')).toBe(';')
    expect(detectarSeparador('')).toBe(';')
  })

  it('o mais frequente vence', () => {
    expect(detectarSeparador('tipo;modelo,tamanho,cor,custo')).toBe(',')
  })
})

describe('interpretarCabecalho', () => {
  it('lê o cabeçalho do modelo', () => {
    const primeira = MODELO_CSV.split('\n')[0] ?? ''
    const r = interpretarCabecalho(primeira.split(';'))
    expect(r.faltando).toEqual([])
    expect(r.desconhecidas).toEqual([])
    expect(r.repetidas).toEqual([])
    expect(Object.keys(r.colunas)).toHaveLength(COLUNAS_CSV.length)
    expect(r.colunas.tipo).toBe(0)
    expect(r.colunas.custo).toBe(8)
  })

  it('aceita acento, caixa, espaços e apelidos', () => {
    const r = interpretarCabecalho([
      ' Tipo de Peça ',
      'MODELO',
      'Tamanho',
      'Cor',
      'Condição',
      'Qtd',
      'Código',
      'Local',
      'Custo Unitário',
    ])
    expect(r.faltando).toEqual([])
    expect(r.desconhecidas).toEqual([])
    expect(r.colunas).toEqual({
      tipo: 0,
      modelo: 1,
      tamanho: 2,
      cor: 3,
      condicao: 4,
      quantidade: 5,
      codigo: 6,
      local: 7,
      custo: 8,
    })
  })

  it('aponta colunas desconhecidas, faltando e repetidas, ignorando células vazias', () => {
    const r = interpretarCabecalho(['tipo', 'modelo', 'Preço', '', 'cor', 'tipo', 'qtd'])
    expect(r.desconhecidas).toEqual(['Preço'])
    expect(r.faltando).toEqual(['tamanho'])
    expect(r.repetidas).toEqual(['tipo'])
    expect(r.colunas).toEqual({ tipo: 0, modelo: 1, cor: 4, quantidade: 6 })
  })
})

describe('interpretarCondicao', () => {
  it('lê pelo rótulo ou pelo nome do enum', () => {
    expect(interpretarCondicao('Usada')).toBe('USADA')
    expect(interpretarCondicao('seminova')).toBe('SEMINOVA')
    expect(interpretarCondicao(' NOVA ')).toBe('NOVA')
    expect(interpretarCondicao('Inservível')).toBe('INSERVIVEL')
    expect(interpretarCondicao('inservivel')).toBe('INSERVIVEL')
    expect(interpretarCondicao('DESGASTADA')).toBe('DESGASTADA')
  })

  it('devolve undefined para o que não é condição', () => {
    expect(interpretarCondicao('')).toBeUndefined()
    expect(interpretarCondicao('boa')).toBeUndefined()
  })
})

describe('interpretarQuantidade', () => {
  it('vazio vale 1', () => {
    expect(interpretarQuantidade('')).toBe(1)
    expect(interpretarQuantidade('   ')).toBe(1)
  })

  it('aceita inteiros de 1 a 5000', () => {
    expect(interpretarQuantidade('3')).toBe(3)
    expect(interpretarQuantidade(' 40 ')).toBe(40)
    expect(interpretarQuantidade('5000')).toBe(5000)
  })

  it('recusa zero, acima do limite e o que não é inteiro', () => {
    expect(interpretarQuantidade('0')).toBeUndefined()
    expect(interpretarQuantidade('5001')).toBeUndefined()
    expect(interpretarQuantidade('2,5')).toBeUndefined()
    expect(interpretarQuantidade('-1')).toBeUndefined()
    expect(interpretarQuantidade('dez')).toBeUndefined()
  })
})

describe('separarCaminhoLocal', () => {
  it('separa por > e apara os espaços', () => {
    expect(separarCaminhoLocal('Sala do acervo > Arara A')).toEqual(['Sala do acervo', 'Arara A'])
    expect(separarCaminhoLocal('Sala>Arara   A>  Caixa 1 ')).toEqual(['Sala', 'Arara A', 'Caixa 1'])
    expect(separarCaminhoLocal('Depósito')).toEqual(['Depósito'])
  })

  it('texto vazio não tem caminho', () => {
    expect(separarCaminhoLocal('')).toEqual([])
    expect(separarCaminhoLocal(' > ')).toEqual([])
  })
})

describe('normalizarCsv', () => {
  it('tira o BOM, troca CRLF por LF e apara o fim', () => {
    expect(normalizarCsv('\uFEFFtipo;modelo\r\nBeca;Tradicional\r\n\r\n')).toBe(
      'tipo;modelo\nBeca;Tradicional',
    )
    expect(normalizarCsv('a\rb\r\nc\n')).toBe('a\nb\nc')
  })

  it('o mesmo arquivo salvo de formas diferentes dá o mesmo texto', () => {
    expect(normalizarCsv('\uFEFFa;b\r\n1;2\r\n')).toBe(normalizarCsv('a;b\n1;2'))
  })

  it('não mexe no começo dos dados', () => {
    expect(normalizarCsv('  a;b')).toBe('  a;b')
  })
})

describe('MODELO_CSV', () => {
  it('tem o cabeçalho e 3 linhas de exemplo, em ponto e vírgula', () => {
    const linhas = normalizarCsv(MODELO_CSV).split('\n')
    expect(linhas).toHaveLength(4)
    expect(detectarSeparador(linhas[0] ?? '')).toBe(';')
    for (const linha of linhas) expect(linha.split(';')).toHaveLength(COLUNAS_CSV.length)
  })
})
