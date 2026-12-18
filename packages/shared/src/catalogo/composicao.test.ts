import { describe, expect, it } from 'vitest'
import { descreverComposicao, type ItemComposicao } from './composicao'

function item(parcial: Partial<ItemComposicao>): ItemComposicao {
  return {
    tipoNome: 'Beca',
    modeloNome: null,
    qtd: 1,
    obrigatorio: true,
    regraCor: 'FIXA',
    condicaoMin: null,
    condicaoMinTipo: 'USADA',
    ...parcial,
  }
}

describe('descreverComposicao', () => {
  const itens = [
    item({ tipoNome: 'Beca' }),
    item({ tipoNome: 'Capelo' }),
    item({
      tipoNome: 'Faixa',
      regraCor: 'POR_TURMA',
      modeloNome: 'Faixa de cetim',
      condicaoMin: 'SEMINOVA',
    }),
    item({ tipoNome: 'Borla', qtd: 2, regraCor: 'POR_TURMA' }),
    item({ tipoNome: 'Jabô', obrigatorio: false }),
  ]
  const r = descreverComposicao(itens)

  it('separa obrigatórios e opcionais e soma as peças obrigatórias', () => {
    expect(r.obrigatorios).toHaveLength(4)
    expect(r.opcionais).toHaveLength(1)
    expect(r.totalPecasObrigatorias).toBe(5)
  })

  it('descreve a linha com condição herdada', () => {
    expect(r.obrigatorios[0]).toEqual({
      titulo: '1 × Beca',
      detalhes: [
        'Qualquer modelo',
        'Cor fixa sem cor escolhida: o painel conta qualquer cor',
        'Condição mínima: Usada (padrão do tipo)',
      ],
    })
    expect(r.obrigatorios[3]?.titulo).toBe('2 × Borla')
  })

  it('descreve a linha com condição própria e modelo', () => {
    expect(r.obrigatorios[2]?.detalhes).toEqual([
      'Faixa de cetim',
      'Cor por turma',
      'Condição mínima: Seminova',
    ])
  })

  it('monta o resumo', () => {
    expect(r.resumo).toBe('Beca, Capelo, Faixa e Borla + 1 opcional')
    expect(descreverComposicao([item({ tipoNome: 'Beca' })]).resumo).toBe('Beca')
    expect(descreverComposicao([]).resumo).toBe('')
  })

  it('usa a mais exigente quando a condição do item é mais frouxa', () => {
    const l = descreverComposicao([item({ condicaoMin: 'DESGASTADA' })]).obrigatorios[0]
    expect(l?.detalhes[2]).toBe('Condição mínima: Usada')
  })

  it('cita a cor fixa do item quando há uma (D-097)', () => {
    const [comCor] = descreverComposicao([item({ corFixa: ' Preto ' })]).obrigatorios
    expect(comCor?.detalhes).toContain('Cor fixa: Preto')
    const [porTurma] = descreverComposicao([item({ regraCor: 'POR_TURMA' })]).obrigatorios
    expect(porTurma?.detalhes).toContain('Cor por turma')
  })
})
