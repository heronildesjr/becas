import { describe, expect, it } from 'vitest'
import type { Kit } from '@becas/shared'
import { descreverKit, resumoFalado } from './composicao'

const ID = '0197a3a0-0000-7000-8000-000000000001'

function item(nome: string, extra: Partial<Kit['itens'][number]> = {}): Kit['itens'][number] {
  return {
    id: ID,
    ordem: 0,
    tipoPeca: { id: ID, nome, rastreio: 'UNITARIO', ativo: true, condicaoMinLocacao: 'USADA' },
    modelo: null,
    qtd: 1,
    obrigatorio: true,
    regraCor: 'FIXA',
    corFixa: null,
    condicaoMin: null,
    ...extra,
  }
}

describe('descreverKit', () => {
  it('resume obrigatórios e opcionais', () => {
    const composicao = descreverKit({
      itens: [item('Beca'), item('Capelo'), item('Jabô', { obrigatorio: false })],
    })
    expect(composicao.resumo).toBe('Beca e Capelo + 1 opcional')
    expect(composicao.totalPecasObrigatorias).toBe(2)
  })

  it('usa a condição do tipo quando o item não define a própria', () => {
    const composicao = descreverKit({
      itens: [item('Beca'), item('Capelo', { condicaoMin: 'SEMINOVA' })],
    })
    expect(composicao.obrigatorios[0]?.detalhes).toContain(
      'Condição mínima: Usada (padrão do tipo)',
    )
    expect(composicao.obrigatorios[1]?.detalhes).toContain('Condição mínima: Seminova')
  })
})

describe('resumoFalado', () => {
  const base = { obrigatorios: [], opcionais: [], totalPecasObrigatorias: 0 }
  const linha = { titulo: 'x', detalhes: [] }

  it('kit vazio', () => {
    expect(resumoFalado(base, false, [])).toBe('Nenhum item no kit.')
  })

  it('conta itens, obrigatórios e peças', () => {
    const composicao = {
      obrigatorios: [linha, linha],
      opcionais: [linha],
      totalPecasObrigatorias: 3,
    }
    expect(resumoFalado(composicao, false, [])).toBe(
      '3 itens, 2 obrigatórios, 3 peças por beca completa.',
    )
  })

  it('singular e avisos', () => {
    const composicao = { obrigatorios: [], opcionais: [linha], totalPecasObrigatorias: 0 }
    expect(resumoFalado(composicao, true, ['Capelo'])).toBe(
      '1 item, 0 obrigatórios, 0 peças por beca completa. Aviso: nenhum item obrigatório. Aviso: inativos: Capelo.',
    )
  })
})
