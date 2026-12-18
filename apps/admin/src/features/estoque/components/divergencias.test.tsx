import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import type { ItemContagem } from '@becas/shared'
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

const html = (elemento: ReactElement) =>
  renderToStaticMarkup(<MemoryRouter>{elemento}</MemoryRouter>)

describe('ItemDivergente', () => {
  it('peça com etiqueta: código com link para a ficha, locais e explicação, sem números', () => {
    const saida = html(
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
    expect(saida).toContain('href="/almoxarifado/unidades/u1"')
    expect(saida).toContain('BC-0007')
    expect(saida).toContain('Beca tradicional M Preto')
    expect(saida).toContain('Sistema: Sala &gt; Arara A → Contada: Sala &gt; Arara B')
    expect(saida).not.toContain('Contadas')
    expect(saida).toContain('registre o retorno pela Movimentação')
    // a situação é o título do grupo, não se repete na linha
    expect(saida).not.toContain('>Pendência<')
  })

  it('grupo por quantidade mostra os números', () => {
    const saida = html(
      <ItemDivergente
        item={item({
          unidade: null,
          rastreio: 'QUANTIDADE',
          situacao: 'FALTA',
          qtdSistema: 8,
          qtdContada: 6,
          divergencia: -2,
        })}
      />,
    )
    expect(saida).toContain('No sistema 8 · Contadas 6 · Diferença -2')
  })

  it('na cega aberta (sem situação, sem número do sistema) não inventa nada', () => {
    const saida = html(<ItemDivergente item={item({ unidade: null, rastreio: 'QUANTIDADE' })} />)
    expect(saida).not.toContain('No sistema')
    expect(saida).not.toContain('Diferença')
  })
})

describe('ResumoDasSituacoes', () => {
  it('lista cada grupo com o número escrito e o Confere por último', () => {
    const saida = html(
      <ResumoDasSituacoes
        grupos={[
          { situacao: 'FALTA', rotulo: 'Falta', total: 2 },
          { situacao: 'LOCAL', rotulo: 'Local diferente', total: 1 },
        ]}
        confere={10}
      />,
    )
    expect(saida).toMatch(/Falta: <span[^>]*>2</)
    expect(saida).toMatch(/Local diferente: <span[^>]*>1</)
    expect(saida.indexOf('Confere: 10')).toBeGreaterThan(saida.indexOf('Local diferente'))
  })
})
