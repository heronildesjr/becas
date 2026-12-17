import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './tabs'

function exemplo(valor: string) {
  return renderToStaticMarkup(
    <Tabs value={valor}>
      <TabsList aria-label="Seções">
        <TabsTrigger value="leitura">Por leitura</TabsTrigger>
        <TabsTrigger value="quantidade">Por quantidade</TabsTrigger>
      </TabsList>
      <TabsContent value="leitura">Painel da leitura</TabsContent>
      <TabsContent value="quantidade">Painel da quantidade</TabsContent>
    </Tabs>,
  )
}

describe('Tabs', () => {
  it('expõe a lista de abas com o papel tablist', () => {
    const html = exemplo('leitura')
    expect(html).toContain('role="tablist"')
    expect(html).toContain('aria-label="Seções"')
    expect(html.match(/role="tab"/g)).toHaveLength(2)
  })

  it('marca só a aba ativa com aria-selected', () => {
    const html = exemplo('quantidade')
    const abas = html.match(/<button[^>]*role="tab"[^>]*>/g) ?? []
    expect(abas).toHaveLength(2)
    expect(abas[0]).toContain('aria-selected="false"')
    expect(abas[0]).toContain('data-state="inactive"')
    expect(abas[1]).toContain('aria-selected="true"')
    expect(abas[1]).toContain('data-state="active"')
  })

  it('só o painel da aba ativa tem conteúdo e está ligado à aba por aria-labelledby', () => {
    const html = exemplo('leitura')
    expect(html).toContain('Painel da leitura')
    expect(html).not.toContain('Painel da quantidade')
    const paineis = html.match(/<div[^>]*role="tabpanel"[^>]*>/g) ?? []
    expect(paineis.filter((p) => !p.includes('hidden'))).toHaveLength(1)
    expect(html).toMatch(/role="tabpanel"[^>]*aria-labelledby="/)
  })

  it('a lista rola na horizontal em tela estreita', () => {
    expect(exemplo('leitura')).toContain('overflow-x-auto')
  })

  it('o gatilho mostra foco visível', () => {
    expect(exemplo('leitura')).toContain('focus-visible:ring-3')
  })
})
