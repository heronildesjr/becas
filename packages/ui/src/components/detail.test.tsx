import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { DetailHeader, DetailPage, DetailSection, DetailTabs, abaAtual } from './detail'

function renderizar(conteudo: React.ReactNode, url = '/') {
  return renderToStaticMarkup(<MemoryRouter initialEntries={[url]}>{conteudo}</MemoryRouter>)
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

const ABAS = [
  { id: 'linha-do-tempo', rotulo: 'Linha do tempo', contagem: 12, conteudo: <p>Eventos</p> },
  { id: 'dados', rotulo: 'Dados', conteudo: <p>Ficha</p> },
  { id: 'fotos', rotulo: 'Fotos', contagem: 0, conteudo: <p>Imagens</p> },
]

describe('abaAtual', () => {
  it('usa a aba pedida na URL', () => {
    expect(abaAtual(new URLSearchParams('aba=dados'), ABAS)).toBe('dados')
    expect(abaAtual(new URLSearchParams('x=1&aba=fotos'), ABAS)).toBe('fotos')
  })

  it('sem parâmetro ou com valor desconhecido cai na primeira', () => {
    expect(abaAtual(new URLSearchParams(''), ABAS)).toBe('linha-do-tempo')
    expect(abaAtual(new URLSearchParams('aba=outra'), ABAS)).toBe('linha-do-tempo')
    expect(abaAtual(new URLSearchParams('aba='), ABAS)).toBe('linha-do-tempo')
  })

  it('aceita outro nome de parâmetro e lista vazia', () => {
    expect(abaAtual(new URLSearchParams('secao=dados'), ABAS, 'secao')).toBe('dados')
    expect(abaAtual(new URLSearchParams('aba=dados'), [])).toBe('')
  })
})

describe('DetailTabs', () => {
  it('abre na aba da URL e mostra só o conteúdo dela', () => {
    const html = renderizar(<DetailTabs abas={ABAS} />, '/unidades/1?aba=dados')
    const abas = html.match(/<button[^>]*role="tab"[^>]*>/g) ?? []
    expect(abas).toHaveLength(3)
    expect(abas[1]).toContain('aria-selected="true"')
    expect(abas[0]).toContain('aria-selected="false"')
    expect(html).toContain('Ficha')
    expect(html).not.toContain('Eventos')
  })

  it('aba com manterMontada fica no DOM, escondida, quando outra está ativa', () => {
    const abas = [
      { id: 'contar', rotulo: 'Contar', conteudo: <p>Fila de leituras</p>, manterMontada: true },
      { id: 'dados', rotulo: 'Dados', conteudo: <p>Ficha</p> },
    ]
    const html = renderizar(<DetailTabs abas={abas} />, '/c/1?aba=dados')
    expect(html).toContain('Fila de leituras')
    expect(html).toMatch(
      /data-state="inactive"[^>]*data-\[state=inactive\]:hidden|data-\[state=inactive\]:hidden[^>]*data-state="inactive"/,
    )
    expect(html).toContain('Ficha')
  })

  it('sem parâmetro abre na primeira', () => {
    const html = renderizar(<DetailTabs abas={ABAS} />)
    expect(html).toContain('Eventos')
    expect(html).not.toContain('Ficha')
  })

  it('mostra a contagem, inclusive o zero, e omite quando não há', () => {
    const html = renderizar(<DetailTabs abas={ABAS} />)
    expect(html).toMatch(/Linha do tempo<span[^>]*><span class="sr-only">, <\/span>12<\/span>/)
    expect(html).toMatch(/Fotos<span[^>]*><span class="sr-only">, <\/span>0<\/span>/)
    expect(html).toMatch(/Dados<\/button>/)
  })

  it('a lista de abas tem nome acessível', () => {
    expect(renderizar(<DetailTabs abas={ABAS} rotulo="Seções da unidade" />)).toContain(
      'aria-label="Seções da unidade"',
    )
  })

  it('contagem usa raio md', () => {
    expect(renderizar(<DetailTabs abas={ABAS} />)).toContain('rounded-md')
  })
})

describe('DetailSection', () => {
  it('liga o título ao bloco e mostra descrição, ações e corpo', () => {
    const html = renderizar(
      <DetailSection
        title="Dados da peça"
        description="Como foi adquirida"
        actions={<button>Editar</button>}
      >
        <p>Corpo</p>
      </DetailSection>,
    )
    const id = /<h2 id="([^"]+)"[^>]*>Dados da peça<\/h2>/.exec(html)?.[1]
    expect(id).toBeTruthy()
    expect(html).toContain('aria-labelledby="' + id + '"')
    expect(html).toContain('Como foi adquirida')
    expect(html).toContain('Editar')
    expect(html).toContain('Corpo')
  })

  it('sem descrição e sem ações, só título e corpo', () => {
    const html = renderizar(
      <DetailSection title="Fotos">
        <p>Corpo</p>
      </DetailSection>,
    )
    expect(html).not.toContain('text-muted-foreground')
    expect(html).toContain('Corpo')
  })
})
