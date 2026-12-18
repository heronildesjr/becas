import { Boxes } from 'lucide-react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { StatCard } from './stat-card'

function renderizar(conteudo: React.ReactNode) {
  return renderToStaticMarkup(<MemoryRouter>{conteudo}</MemoryRouter>)
}

describe('StatCard', () => {
  it('mostra título, número tabular e legenda', () => {
    const html = renderizar(
      <StatCard titulo="Montáveis agora" valor={32} descricao="Beca completa, Azul royal" />,
    )
    expect(html).toContain('Montáveis agora')
    expect(html).toMatch(/<p class="[^"]*text-2xl[^"]*tabular-nums[^"]*">32<\/p>/)
    expect(html).toContain('Beca completa, Azul royal')
    expect(html).not.toContain('<a ')
  })

  it('o ícone é decorativo', () => {
    const html = renderizar(<StatCard titulo="Peças" valor={3} icone={Boxes} />)
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"/)
  })

  it('com href, o cartão inteiro é o link', () => {
    const html = renderizar(
      <StatCard titulo="Abaixo do mínimo" valor={3} href="/estoque/alertas" />,
    )
    expect(html).toMatch(/^<a [^>]*href="\/estoque\/alertas"/)
    expect(html).toContain('focus-visible:ring-3')
    expect(html.match(/<a /g)).toHaveLength(1)
  })

  it('atenção usa o token warning com ícone e texto', () => {
    const html = renderizar(
      <StatCard titulo="Abaixo do mínimo" valor={3} estado="atencao" textoAtencao="3 variantes" />,
    )
    expect(html).toContain('data-estado="atencao"')
    expect(html).toMatch(
      /<p class="[^"]*text-warning[^"]*"><svg[^>]*aria-hidden="true"[^>]*>.*<\/svg>3 variantes<\/p>/,
    )
  })

  it('normal não mostra o aviso', () => {
    const html = renderizar(<StatCard titulo="Peças" valor={3} />)
    expect(html).not.toContain('text-warning')
    expect(html).toContain('data-estado="normal"')
  })

  it('carregando mostra o esqueleto e esconde o número', () => {
    const html = renderizar(<StatCard titulo="Peças" valor={3} descricao="x" carregando />)
    expect(html).toContain('aria-busy="true"')
    expect(html).toContain('data-slot="skeleton"')
    expect(html).toContain('Carregando Peças')
    expect(html).not.toContain('>3<')
  })

  it('erro: número "-" e "Não carregou" no lugar da legenda (F3-UI-03)', () => {
    const html = renderToStaticMarkup(
      <StatCard titulo="Abaixo do mínimo" valor={3} descricao="Variantes abaixo" estado="erro" />,
    )
    expect(html).toContain('Não carregou')
    expect(html).not.toContain('Variantes abaixo')
    expect(html).not.toContain('>3<')
  })
})
