import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { descreverComposicao, type ItemComposicao } from '@becas/shared'
import { ComposicaoKit } from './composicao-kit'

function item(tipoNome: string, extra: Partial<ItemComposicao> = {}): ItemComposicao {
  return {
    tipoNome,
    modeloNome: null,
    qtd: 1,
    obrigatorio: true,
    regraCor: 'FIXA',
    condicaoMin: null,
    condicaoMinTipo: 'USADA',
    ...extra,
  }
}

describe('ComposicaoKit', () => {
  it('separa obrigatórios e opcionais e conta as peças', () => {
    const composicao = descreverComposicao([
      item('Beca'),
      item('Capelo', { qtd: 2 }),
      item('Jabô', { obrigatorio: false }),
    ])
    const html = renderToStaticMarkup(
      <ComposicaoKit composicao={composicao} semObrigatorio={false} inativos={[]} />,
    )
    expect(html).toContain('Obrigatórios (2)')
    expect(html).toContain('Opcionais (1)')
    expect(html).toContain('1 × Beca')
    expect(html).toContain(
      'Qualquer modelo · Cor fixa sem cor escolhida: o painel conta qualquer cor · Condição mínima: Usada (padrão do tipo)',
    )
    expect(html).toContain('3 peças obrigatórias')
  })

  it('avisa quando não há item obrigatório', () => {
    const composicao = descreverComposicao([item('Jabô', { obrigatorio: false })])
    const html = renderToStaticMarkup(
      <ComposicaoKit composicao={composicao} semObrigatorio inativos={[]} />,
    )
    expect(html).toContain('Nenhum item obrigatório')
    expect(html).not.toContain('Obrigatórios (')
  })

  it('avisa de tipo ou modelo inativo', () => {
    const composicao = descreverComposicao([item('Beca')])
    const html = renderToStaticMarkup(
      <ComposicaoKit composicao={composicao} semObrigatorio={false} inativos={['Beca']} />,
    )
    expect(html).toContain('inativo')
    expect(html).toContain('Beca')
  })

  it('mostra a orientação com a lista vazia', () => {
    const html = renderToStaticMarkup(
      <ComposicaoKit composicao={descreverComposicao([])} semObrigatorio={false} inativos={[]} />,
    )
    expect(html).toContain('Os itens que você adicionar aparecem aqui.')
  })
})
