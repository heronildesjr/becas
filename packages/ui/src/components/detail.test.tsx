import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { DetailHeader, DetailPage } from './detail'

function renderizar(conteudo: React.ReactNode) {
  return renderToStaticMarkup(<MemoryRouter>{conteudo}</MemoryRouter>)
}

describe('DetailHeader', () => {
  it('liga o Voltar ao destino e usa o rótulo informado', () => {
    const html = renderizar(
      <DetailHeader backTo="/catalogo/kits" backLabel="Kits" title="Novo kit" />,
    )
    expect(html).toMatch(/<a [^>]*href="\/catalogo\/kits"/)
    expect(html).toContain('Kits')
  })

  it('usa "Voltar" por padrão', () => {
    const html = renderizar(<DetailHeader backTo="/x" title="Título" />)
    expect(html).toContain('Voltar')
  })

  it('mostra o título em h1, os metadados e as ações', () => {
    const html = renderizar(
      <DetailHeader
        backTo="/x"
        title="Beca completa"
        meta={<span>5 itens</span>}
        actions={<button>Duplicar</button>}
      />,
    )
    expect(html).toMatch(/<h1[^>]*>Beca completa<\/h1>/)
    expect(html).toContain('5 itens')
    expect(html).toContain('Duplicar')
  })

  it('não depende de window no render', () => {
    expect(typeof window).toBe('undefined')
    expect(() => renderizar(<DetailHeader backTo="/x" title="T" />)).not.toThrow()
  })
})

describe('DetailPage', () => {
  it('centraliza o conteúdo', () => {
    const html = renderizar(<DetailPage>conteúdo</DetailPage>)
    expect(html).toContain('max-w-6xl')
    expect(html).toContain('conteúdo')
  })
})
