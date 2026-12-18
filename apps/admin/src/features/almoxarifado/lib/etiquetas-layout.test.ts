import { describe, expect, it } from 'vitest'
import {
  LIMITE_DE_ETIQUETAS,
  MODELOS,
  MODELOS_DE_FOLHA,
  distribuir,
  ehModeloDeFolha,
  escalaDaPrevia,
  etiquetasPorFolha,
  expandirCopias,
  incluiBarras,
  limitarDeslocamento,
  normalizarCopias,
  normalizarInicio,
  posicaoDoSlot,
  resumirImpressao,
} from './etiquetas-layout'

describe('modelos', () => {
  it('etiquetas por folha: 21, 33, 65 e 1', () => {
    expect(etiquetasPorFolha('A4_21')).toBe(21)
    expect(etiquetasPorFolha('A4_33')).toBe(33)
    expect(etiquetasPorFolha('A4_65')).toBe(65)
    expect(etiquetasPorFolha('ROLO')).toBe(1)
  })

  it('todas as etiquetas cabem na página, com folga nas margens', () => {
    for (const id of MODELOS_DE_FOLHA) {
      const m = MODELOS[id]
      const largura =
        m.margemMm.esquerda * 2 +
        m.colunas * m.etiquetaMm.largura +
        (m.colunas - 1) * m.espacoMm.colunas
      const altura =
        m.margemMm.topo * 2 + m.linhas * m.etiquetaMm.altura + (m.linhas - 1) * m.espacoMm.linhas
      expect(largura, id).toBeLessThanOrEqual(m.paginaMm.largura + 0.5)
      expect(altura, id).toBeLessThanOrEqual(m.paginaMm.altura + 0.5)
      // O desenho cabe dentro da etiqueta.
      expect(m.desenho.qrMm + 2 * m.desenho.paddingMm, id).toBeLessThanOrEqual(m.etiquetaMm.altura)
    }
  })

  it('reconhece o id de modelo', () => {
    expect(ehModeloDeFolha('A4_21')).toBe(true)
    expect(ehModeloDeFolha('A4_22')).toBe(false)
    expect(ehModeloDeFolha(null)).toBe(false)
  })

  it('código de barras: o 65 nunca leva, os outros só se a pessoa ligar', () => {
    expect(incluiBarras('A4_65', true)).toBe(false)
    expect(incluiBarras('A4_21', true)).toBe(true)
    expect(incluiBarras('A4_21', false)).toBe(false)
    expect(incluiBarras('A4_33', true)).toBe(true)
    expect(incluiBarras('ROLO', true)).toBe(true)
  })
})

describe('posicaoDoSlot', () => {
  it('A4 21: primeira, segunda coluna e primeira da segunda linha', () => {
    expect(posicaoDoSlot('A4_21', 0)).toMatchObject({ coluna: 0, linha: 0, xMm: 7.25, yMm: 15.15 })
    expect(posicaoDoSlot('A4_21', 1)).toMatchObject({ coluna: 1, linha: 0, xMm: 73.25, yMm: 15.15 })
    expect(posicaoDoSlot('A4_21', 3)).toMatchObject({ coluna: 0, linha: 1, xMm: 7.25, yMm: 53.25 })
    expect(posicaoDoSlot('A4_21', 20)).toMatchObject({
      coluna: 2,
      linha: 6,
      xMm: 139.25,
      yMm: 243.75,
    })
  })

  it('A4 33: última etiqueta', () => {
    expect(posicaoDoSlot('A4_33', 32)).toMatchObject({
      coluna: 2,
      linha: 10,
      xMm: 139.25,
      yMm: 262.8,
    })
  })

  it('A4 65: primeira e última', () => {
    expect(posicaoDoSlot('A4_65', 0)).toMatchObject({ xMm: 4.75, yMm: 10.7 })
    expect(posicaoDoSlot('A4_65', 64)).toMatchObject({
      coluna: 4,
      linha: 12,
      xMm: 167.15,
      yMm: 265.1,
    })
  })

  it('rolo: sempre no canto da página', () => {
    expect(posicaoDoSlot('ROLO', 0)).toMatchObject({ xMm: 0, yMm: 0 })
  })

  it('o deslocamento de calibração soma nos dois eixos', () => {
    expect(posicaoDoSlot('A4_21', 0, { xMm: 1.5, yMm: -2 })).toMatchObject({
      xMm: 8.75,
      yMm: 13.15,
    })
  })
})

describe('distribuir', () => {
  it('sem etiquetas não há folha', () => {
    expect(distribuir(0, 'A4_21', 1)).toEqual([])
  })

  it('uma folha cheia e uma sobra viram duas folhas, a segunda começando no topo', () => {
    const folhas = distribuir(22, 'A4_21', 1)
    expect(folhas.map((f) => f.length)).toEqual([21, 1])
    expect(folhas[1]?.[0]).toMatchObject({ indice: 21, slot: 0, xMm: 7.25, yMm: 15.15 })
  })

  it('a posição inicial pula as etiquetas já usadas só na primeira folha', () => {
    const folhas = distribuir(20, 'A4_21', 5)
    expect(folhas[0]?.[0]).toMatchObject({ indice: 0, slot: 4 })
    // 17 cabem a partir da 5ª posição; as 3 que sobram vão para a próxima folha, do começo.
    expect(folhas.map((f) => f.length)).toEqual([17, 3])
    expect(folhas[1]?.[0]).toMatchObject({ indice: 17, slot: 0 })
  })

  it('começar na última posição usa só ela na primeira folha', () => {
    const folhas = distribuir(2, 'A4_21', 21)
    expect(folhas.map((f) => f.length)).toEqual([1, 1])
  })

  it('rolo: uma etiqueta por página, e a posição inicial não vale', () => {
    const folhas = distribuir(3, 'ROLO', 5)
    expect(folhas.map((f) => f.length)).toEqual([1, 1, 1])
    expect(folhas[0]?.[0]?.slot).toBe(0)
  })

  it('o deslocamento vale em todas as folhas', () => {
    const folhas = distribuir(22, 'A4_21', 1, { xMm: 2, yMm: 0 })
    expect(folhas[0]?.[0]?.xMm).toBe(9.25)
    expect(folhas[1]?.[0]?.xMm).toBe(9.25)
  })
})

describe('normalizações', () => {
  it('posição inicial: de 1 ao total da folha', () => {
    expect(normalizarInicio(0, 'A4_21')).toBe(1)
    expect(normalizarInicio(99, 'A4_21')).toBe(21)
    expect(normalizarInicio(Number.NaN, 'A4_21')).toBe(1)
    expect(normalizarInicio(7.9, 'A4_21')).toBe(7)
    expect(normalizarInicio(10, 'ROLO')).toBe(1)
  })

  it('cópias: de 1 a 20', () => {
    expect(normalizarCopias(0)).toBe(1)
    expect(normalizarCopias(3)).toBe(3)
    expect(normalizarCopias(100)).toBe(20)
  })

  it('deslocamento: de -10 a 10 em passos de 0,1', () => {
    expect(limitarDeslocamento(2.345)).toBe(2.3)
    expect(limitarDeslocamento(50)).toBe(10)
    expect(limitarDeslocamento(-50)).toBe(-10)
    expect(limitarDeslocamento(Number.NaN)).toBe(0)
  })
})

describe('expandirCopias', () => {
  it('repete cada item em sequência', () => {
    expect(expandirCopias(['a', 'b'], 2)).toEqual({ lista: ['a', 'a', 'b', 'b'], cortadas: 0 })
  })

  it('corta no limite de 500 e conta o que ficou de fora', () => {
    const itens = Array.from({ length: 300 }, (_, i) => i)
    const r = expandirCopias(itens, 2)
    expect(LIMITE_DE_ETIQUETAS).toBe(500)
    expect(r.lista).toHaveLength(500)
    expect(r.cortadas).toBe(100)
  })

  it('exatamente no limite não corta', () => {
    const itens = Array.from({ length: 500 }, (_, i) => i)
    expect(expandirCopias(itens, 1).cortadas).toBe(0)
  })
})

describe('resumirImpressao', () => {
  it('conta etiquetas e folhas', () => {
    expect(resumirImpressao(0, 'A4_21', 1)).toBe('Nenhuma etiqueta para imprimir')
    expect(resumirImpressao(1, 'A4_21', 1)).toBe('1 etiqueta em 1 folha')
    expect(resumirImpressao(22, 'A4_21', 1)).toBe('22 etiquetas em 2 folhas')
    expect(resumirImpressao(3, 'ROLO', 1)).toBe('3 etiquetas em 3 páginas')
  })
})

describe('escalaDaPrevia', () => {
  it('a folha A4 inteira cabe em 390 px (largura de celular) e o rolo é ampliado', () => {
    const MM_POR_PX = 25.4 / 96
    for (const id of ['A4_21', 'A4_33', 'A4_65'] as const) {
      const largura = MODELOS[id].paginaMm.largura * escalaDaPrevia(id)
      expect(largura / MM_POR_PX, id).toBeLessThan(358)
    }
    expect(escalaDaPrevia('ROLO')).toBeGreaterThan(1)
  })
})
