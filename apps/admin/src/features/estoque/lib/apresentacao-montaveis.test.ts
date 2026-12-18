import { describe, expect, it } from 'vitest'
import type { MontaveisDoKit, ResultadoRecorte } from '@becas/shared'
import {
  anunciarMontaveis,
  corEscolhida,
  kitEscolhido,
  linhasDosItens,
  tabelasPorTamanho,
  temCorDeTurma,
  textoDoGargalo,
  textoDoProximo,
  legendaDosMontaveis,
  textoDoTotal,
} from './apresentacao-montaveis'

/** O recorte AGORA, cor Azul royal, do dataset do §3.4 do plano da F3 (só o que a tela usa). */
const AGORA: ResultadoRecorte = {
  total: 4,
  gargalos: [{ itemId: 'i3', rotulo: 'Faixa' }],
  itens: [
    {
      itemId: 'i1',
      rotulo: 'Beca',
      obrigatorio: true,
      qtdPorKit: 1,
      aptas: 9,
      kits: 9,
      sobra: 5,
      porTamanho: [],
    },
    {
      itemId: 'i2',
      rotulo: 'Capelo clássico',
      obrigatorio: true,
      qtdPorKit: 1,
      aptas: 8,
      kits: 8,
      sobra: 4,
      porTamanho: [],
    },
    {
      itemId: 'i3',
      rotulo: 'Faixa',
      obrigatorio: true,
      qtdPorKit: 2,
      aptas: 9,
      kits: 4,
      sobra: 1,
      porTamanho: [],
    },
    {
      itemId: 'i4',
      rotulo: 'Borla',
      obrigatorio: false,
      qtdPorKit: 1,
      aptas: 1,
      kits: 1,
      sobra: 0,
      porTamanho: [],
    },
  ],
  porTamanho: [
    {
      itemId: 'i1',
      rotulo: 'Beca',
      tamanhos: [
        {
          tamanhoId: 'p',
          rotulo: 'P',
          total: 3,
          gargalos: [{ itemId: 'i1', rotulo: 'Beca', tamanho: 'P' }],
          proximo: {
            liberam: 1,
            pecas: [
              { itemId: 'i1', rotulo: 'Beca', tamanhoId: 'p', tamanho: 'P', cor: null, qtd: 1 },
            ],
          },
        },
        {
          tamanhoId: 'm',
          rotulo: 'M',
          total: 4,
          gargalos: [{ itemId: 'i3', rotulo: 'Faixa', tamanho: null }],
          proximo: null,
        },
      ],
    },
  ],
  proximo: {
    liberam: 4,
    pecas: [
      { itemId: 'i3', rotulo: 'Faixa', tamanhoId: null, tamanho: null, cor: 'Azul royal', qtd: 8 },
    ],
  },
}

function kit(id: string, cores: (string | null)[]): MontaveisDoKit {
  return {
    kit: { id, nome: `Kit ${id}` },
    cores: cores.map((cor) => ({ cor, recortes: { AGORA, ACERVO: AGORA } })),
    geradoEm: '2026-12-18T13:00:00.000Z',
    amostra: { pecas: 40 },
  }
}

describe('escolhas da URL', () => {
  it('kit e cor pedidos, ou o primeiro quando faltam ou sumiram', () => {
    const kits = [kit('a', ['Azul royal', 'Verde']), kit('b', [null])]
    expect(kitEscolhido(kits, 'b')?.kit.id).toBe('b')
    expect(kitEscolhido(kits, 'sumiu')?.kit.id).toBe('a')
    expect(kitEscolhido([], undefined)).toBeUndefined()
    const [a, b] = kits
    if (!a || !b) throw new Error('dataset')
    expect(corEscolhida(a, 'Verde')?.cor).toBe('Verde')
    expect(corEscolhida(a, null)?.cor).toBe('Azul royal')
    expect(temCorDeTurma(a)).toBe(true)
    expect(temCorDeTurma(b)).toBe(false)
  })
})

describe('textos', () => {
  it('total, gargalo e próximo patamar', () => {
    expect(textoDoTotal(4)).toBe('4 becas completas')
    expect(textoDoTotal(1)).toBe('1 beca completa')
    expect(textoDoGargalo(AGORA)).toBe('Peça-gargalo: Faixa')
    expect(
      textoDoGargalo({
        ...AGORA,
        gargalos: [
          { itemId: 'i2', rotulo: 'Capelo' },
          { itemId: 'i3', rotulo: 'Faixa' },
        ],
      }),
    ).toBe('Peça-gargalo: Capelo (empatada com Faixa)')
    expect(textoDoProximo(AGORA)).toBe('Faltam 8 peças aptas de Faixa Azul royal para +4 kits.')
    expect(textoDoProximo({ ...AGORA, proximo: null })).toBe('Sem próximo patamar a mostrar.')
  })

  it('anuncia o que mudou', () => {
    expect(anunciarMontaveis('Kit de teste', 'Azul royal', 'AGORA', AGORA)).toBe(
      'Kit de teste na cor Azul royal, em estoque agora: 4 becas completas. Peça-gargalo: Faixa.',
    )
  })
})

describe('linhasDosItens', () => {
  it('marca o gargalo e diz em quantos kits entra o opcional', () => {
    const linhas = linhasDosItens(AGORA)
    expect(linhas.filter((l) => l.gargalo).map((l) => l.rotulo)).toEqual(['Faixa'])
    expect(linhas.find((l) => l.itemId === 'i4')?.observacao).toBe('Entra em 1 dos 4 kits')
    expect(linhas.find((l) => l.itemId === 'i1')?.observacao).toBeNull()
  })

  it('sem kit nenhum, o opcional não diz "0 dos 0 kits"', () => {
    const linhas = linhasDosItens({ ...AGORA, total: 0 })
    expect(linhas.find((l) => l.itemId === 'i4')?.observacao).toBeNull()
  })
})

describe('tabelasPorTamanho', () => {
  it('gargalo com o tamanho e a frase do patamar por linha', () => {
    const [beca] = tabelasPorTamanho(AGORA)
    expect(beca?.linhas).toEqual([
      {
        tamanhoId: 'p',
        rotulo: 'P',
        total: 3,
        gargalo: 'Beca tam. P',
        proximo: 'Falta 1 peça apta de Beca tam. P para +1 kit.',
      },
      { tamanhoId: 'm', rotulo: 'M', total: 4, gargalo: 'Faixa', proximo: '-' },
    ])
  })
})

describe('legendaDosMontaveis', () => {
  it('kit, cor e o acervo apto total em forma curta', () => {
    const recortes = { AGORA: { ...AGORA }, ACERVO: { ...AGORA, total: 9 } }
    expect(
      legendaDosMontaveis(
        { kit: { id: 'k', nome: 'Beca completa' } },
        { cor: 'Azul royal', recortes },
      ),
    ).toBe('Kit Beca completa, cor Azul royal. No acervo apto total: 9')
    expect(legendaDosMontaveis({ kit: { id: 'k', nome: 'Beca' } }, { cor: null, recortes })).toBe(
      'Kit Beca. No acervo apto total: 9',
    )
  })
})
