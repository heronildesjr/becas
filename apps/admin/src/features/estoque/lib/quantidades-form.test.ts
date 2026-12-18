import { describe, expect, it } from 'vitest'
import type { ItemContagem } from '@becas/shared'
import {
  linhasDeQuantidade,
  naoContadas,
  quantidadesAlteradas,
  valoresIniciais,
} from './quantidades-form'

const LOCAL = { id: '0190f3c2-8a4e-7b1a-9c3d-2f6e5a4b3c21', caminho: 'Sala > Arara B' }

function item(parcial: Partial<ItemContagem>): ItemContagem {
  return {
    id: 'i1',
    rastreio: 'QUANTIDADE',
    variante: {
      id: 'v1',
      cor: 'Azul royal',
      rotulo: 'Faixa de cetim Único Azul royal',
      modelo: { id: 'm1', nome: 'Faixa de cetim' },
      tipoPeca: { id: 't1', nome: 'Faixa' },
      tamanho: { id: 's1', rotulo: 'Único' },
    },
    unidade: null,
    condicao: 'NOVA',
    local: LOCAL,
    localContado: null,
    qtdContada: null,
    contadoEm: null,
    contadoPor: null,
    ...parcial,
  }
}

describe('linhasDeQuantidade', () => {
  it('só grupos (sem unidade), com o local do retrato e sem supor qtdSistema', () => {
    const linhas = linhasDeQuantidade([
      item({}),
      item({ id: 'i2', unidade: { id: 'u1', codigo: 'BC-1' }, rastreio: 'UNITARIO' }),
      item({ id: 'i3', qtdContada: 4, qtdSistema: 6 }),
    ])
    expect(linhas.map((l) => l.itemId)).toEqual(['i1', 'i3'])
    expect(linhas[0]).not.toHaveProperty('qtdSistema')
    expect(linhas[1]).toMatchObject({ gravada: 4, qtdSistema: 6, localCaminho: 'Sala > Arara B' })
  })

  it('grupo encontrado sem local do retrato usa o local contado', () => {
    const [linha] = linhasDeQuantidade([item({ local: null, localContado: LOCAL })])
    expect(linha?.localId).toBe(LOCAL.id)
  })
})

describe('quantidadesAlteradas', () => {
  const linhas = linhasDeQuantidade([
    item({ id: 'a' }),
    item({ id: 'b', qtdContada: 3, condicao: 'USADA' }),
    item({ id: 'c', qtdContada: 2 }),
  ])

  it('manda só o que mudou; vazio e igual ficam de fora', () => {
    const form = valoresIniciais(linhas)
    expect(quantidadesAlteradas(linhas, form)).toEqual([])
    form.valores[0] = { qtd: 0 }
    form.valores[1] = { qtd: 5 }
    form.valores[2] = { qtd: null }
    expect(quantidadesAlteradas(linhas, form)).toEqual([
      { varianteId: 'v1', condicao: 'NOVA', localId: LOCAL.id, qtdContada: 0 },
      { varianteId: 'v1', condicao: 'USADA', localId: LOCAL.id, qtdContada: 5 },
    ])
  })

  it('valor inválido não entra', () => {
    expect(
      quantidadesAlteradas(linhas, { valores: [{ qtd: -1 }, { qtd: 1.5 }, { qtd: 2 }] }),
    ).toEqual([])
  })

  it('naoContadas lista os grupos sem número gravado', () => {
    expect(naoContadas(linhas).map((l) => l.itemId)).toEqual(['a'])
  })
})
