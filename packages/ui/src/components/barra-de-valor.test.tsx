import { formatarCentavos } from '@becas/shared'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { BarraDeValor, larguraDaBarra } from './barra-de-valor'

describe('larguraDaBarra', () => {
  it('proporcional ao máximo, entre 0 e 100', () => {
    expect(larguraDaBarra(5, 10)).toBe(50)
    expect(larguraDaBarra(10, 10)).toBe(100)
    expect(larguraDaBarra(15, 10)).toBe(100)
    expect(larguraDaBarra(0, 10)).toBe(0)
    expect(larguraDaBarra(-3, 10)).toBe(0)
  })

  it('máximo zero ou valor inválido dá 0', () => {
    expect(larguraDaBarra(3, 0)).toBe(0)
    expect(larguraDaBarra(Number.NaN, 10)).toBe(0)
    expect(larguraDaBarra(3, Number.POSITIVE_INFINITY)).toBe(0)
  })
})

describe('BarraDeValor', () => {
  it('é uma imagem com rótulo e valor no aria-label', () => {
    const html = renderToStaticMarkup(<BarraDeValor rotulo="Seminova" valor={1250} maximo={2000} />)
    expect(html).toMatch(/^<div role="img" aria-label="Seminova: 1\.250"/)
    expect(html).toContain('width:62.5%')
  })

  it('escreve rótulo e número ao lado da barra', () => {
    const html = renderToStaticMarkup(<BarraDeValor rotulo="Nova" valor={12} maximo={20} />)
    expect(html).toContain('>Nova</span>')
    expect(html).toMatch(/tabular-nums">12<\/span>/)
  })

  it('aceita formato e destaque em degrau de cinza', () => {
    const html = renderToStaticMarkup(
      <BarraDeValor
        rotulo="Beca"
        valor={123450}
        maximo={123450}
        formato={formatarCentavos}
        destaque
      />,
    )
    expect(html).toContain('aria-label="Beca: R$ 1.234,50"')
    expect(html).toContain('bg-chart-1')
    expect(html).toContain('width:100%')
  })

  it('sem destaque usa o degrau do meio e trilho muted', () => {
    const html = renderToStaticMarkup(<BarraDeValor rotulo="Usada" valor={0} maximo={0} />)
    expect(html).toContain('bg-chart-3')
    expect(html).toContain('bg-muted')
    expect(html).toContain('width:0%')
  })
})
