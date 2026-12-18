import { describe, expect, it } from 'vitest'
import { resumoVazio, type ItemContagem } from '@becas/shared'
import {
  fraseDaAprovacao,
  fraseDoResultado,
  gruposDoResumo,
  locaisDoItem,
  nomeDoItem,
  numerosDoItem,
} from './divergencias-grupos'

const A = { id: '0190f3c2-8a4e-7b1a-9c3d-2f6e5a4b3c21', caminho: 'Sala > Arara A' }
const B = { id: '0190f3c2-8a4e-7b1a-9c3d-2f6e5a4b3c22', caminho: 'Sala > Arara B' }

function item(parcial: Partial<ItemContagem>): ItemContagem {
  return {
    id: 'i1',
    rastreio: 'UNITARIO',
    variante: {
      id: 'v1',
      cor: 'Preto',
      rotulo: 'Beca tradicional M Preto',
      modelo: { id: 'm1', nome: 'Beca tradicional' },
      tipoPeca: { id: 't1', nome: 'Beca' },
      tamanho: { id: 's1', rotulo: 'M' },
    },
    unidade: { id: 'u1', codigo: 'BC-0007' },
    condicao: 'NOVA',
    localContado: null,
    qtdContada: null,
    contadoEm: null,
    contadoPor: null,
    ...parcial,
  }
}

describe('gruposDoResumo', () => {
  it('só os grupos com itens, na ordem da aba, sem o Confere', () => {
    const resumo = { ...resumoVazio(), OK: 10, LOCAL: 1, FALTA: 2, ALTERADO: 1 }
    expect(gruposDoResumo(resumo).map((g) => `${g.rotulo} ${g.total}`)).toEqual([
      'Falta 2',
      'Local diferente 1',
      'Mudou durante a contagem 1',
    ])
  })

  it('sem resumo (cega aberta) não há grupo', () => {
    expect(gruposDoResumo(undefined)).toEqual([])
  })
})

describe('fraseDaAprovacao', () => {
  it('diz o que gera e o que fica fora', () => {
    expect(fraseDaAprovacao({ ...resumoVazio(), FALTA: 3, SOBRA: 1, LOCAL: 2, ALTERADO: 2 })).toBe(
      'Ajusta 3 itens em falta, 1 item com sobra e 2 transferências de local. 2 itens mudaram durante a contagem e ficam fora. Não dá para desfazer.',
    )
  })

  it('nada a ajustar', () => {
    expect(fraseDaAprovacao({ ...resumoVazio(), OK: 4, PENDENCIA: 1 })).toBe(
      'Nada a ajustar: a contagem confere com o sistema. 1 pendência fica fora do ajuste. Não dá para desfazer.',
    )
  })
})

describe('fraseDoResultado', () => {
  it('usa os números do servidor', () => {
    expect(
      fraseDoResultado({
        movimentos: { faltas: 1, sobras: 0, transferencias: 1 },
        foraDoAjuste: { alterados: 1, pendencias: 0 },
      }),
    ).toBe('Estoque ajustado: 1 falta e 1 transferência. 1 item ficou fora.')
  })
})

describe('item divergente', () => {
  it('nome, números e locais sem supor campos ausentes', () => {
    expect(nomeDoItem(item({}))).toBe('BC-0007')
    expect(nomeDoItem(item({ unidade: null, rastreio: 'QUANTIDADE' }))).toBe(
      'Beca tradicional M Preto',
    )
    expect(numerosDoItem(item({ qtdContada: 6, qtdSistema: 8, divergencia: -2 }))).toBe(
      'No sistema 8 · Contadas 6 · Diferença -2',
    )
    expect(numerosDoItem(item({ qtdContada: 1, divergencia: 1 }))).toBe('Contadas 1 · Diferença +1')
    expect(locaisDoItem(item({ local: A, localContado: B }))).toBe(
      'No sistema: Sala > Arara A. Lida em: Sala > Arara B',
    )
    expect(locaisDoItem(item({ local: A, localContado: A }))).toBe('Sala > Arara A')
    expect(locaisDoItem(item({}))).toBe('-')
  })
})
