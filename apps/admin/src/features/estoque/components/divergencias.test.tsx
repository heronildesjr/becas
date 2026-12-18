import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SITUACOES_ITEM, ROTULO_SITUACAO_ITEM, type ItemContagem } from '@becas/shared'
import { ItemDivergente, ResumoDasSituacoes } from './divergencias'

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
    localContado: { id: 'l1', caminho: 'Sala > Arara B' },
    qtdContada: 1,
    contadoEm: null,
    contadoPor: null,
    ...parcial,
  }
}

describe('ItemDivergente', () => {
  it.each(SITUACOES_ITEM)('a situação %s aparece em texto, não só por cor', (situacao) => {
    const html = renderToStaticMarkup(<ItemDivergente item={item({ situacao })} />)
    expect(html).toContain(`>${ROTULO_SITUACAO_ITEM[situacao]}<`)
  })

  it('mostra código, variante, local, números e a explicação gravada', () => {
    const html = renderToStaticMarkup(
      <ItemDivergente
        item={item({
          situacao: 'PENDENCIA',
          local: { id: 'l2', caminho: 'Sala > Arara A' },
          qtdSistema: 0,
          divergencia: 1,
          texto: 'Está como Em uso no sistema: registre o retorno pela Movimentação',
        })}
      />,
    )
    expect(html).toContain('BC-0007')
    expect(html).toContain('Beca tradicional M Preto')
    expect(html).toContain('No sistema: Sala &gt; Arara A. Lida em: Sala &gt; Arara B')
    expect(html).toContain('No sistema 0 · Contadas 1 · Diferença +1')
    expect(html).toContain('registre o retorno pela Movimentação')
  })

  it('na cega aberta (sem situação, sem número do sistema) não inventa nada', () => {
    const html = renderToStaticMarkup(<ItemDivergente item={item({})} />)
    expect(html).not.toContain('No sistema')
    expect(html).not.toContain('Diferença')
  })
})

describe('ResumoDasSituacoes', () => {
  it('lista cada grupo com o número escrito e o Confere por último', () => {
    const html = renderToStaticMarkup(
      <ResumoDasSituacoes
        grupos={[
          { situacao: 'FALTA', rotulo: 'Falta', total: 2 },
          { situacao: 'LOCAL', rotulo: 'Local diferente', total: 1 },
        ]}
        confere={10}
      />,
    )
    expect(html).toContain('Falta: 2')
    expect(html).toContain('Local diferente: 1')
    expect(html.indexOf('Confere: 10')).toBeGreaterThan(html.indexOf('Local diferente'))
  })
})
