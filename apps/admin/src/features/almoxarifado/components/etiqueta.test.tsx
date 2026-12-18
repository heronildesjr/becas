import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Etiqueta } from './etiqueta'
import { FolhaDeEtiquetas } from './folha-de-etiquetas'

const IMAGENS = {
  qr: 'data:image/svg+xml;charset=utf-8,qr',
  barras: 'data:image/svg+xml;charset=utf-8,barras',
}

describe('Etiqueta', () => {
  it('leva o código em texto, a peça numa linha e o QR', () => {
    const html = renderToStaticMarkup(
      <Etiqueta
        modelo="A4_21"
        codigo="B0000018"
        peca="Beca tradicional M Preto"
        barras
        imagens={IMAGENS}
      />,
    )
    expect(html).toContain('B0000018')
    expect(html).toContain('Beca tradicional M Preto')
    expect(html).toContain(IMAGENS.qr)
    // Até duas linhas: o modelo não é cortado no meio da palavra nos modelos de 21 e de 33.
    expect(html).toContain('line-clamp-2')
  })

  it('no modelo de 65 a peça fica numa linha só', () => {
    const html = renderToStaticMarkup(
      <Etiqueta modelo="A4_65" codigo="B0000018" peca="Beca tradicional M Preto" barras={false} />,
    )
    expect(html).toContain('truncate')
  })

  it('no modelo de 21 o código de barras entra quando ligado e sai quando desligado', () => {
    const ligado = renderToStaticMarkup(
      <Etiqueta modelo="A4_21" codigo="B0000018" peca="Beca" barras imagens={IMAGENS} />,
    )
    const desligado = renderToStaticMarkup(
      <Etiqueta modelo="A4_21" codigo="B0000018" peca="Beca" barras={false} imagens={IMAGENS} />,
    )
    expect(ligado).toContain('data-barras')
    expect(desligado).not.toContain('data-barras')
  })

  it('no modelo de 65 nunca há código de barras, mesmo ligado', () => {
    const html = renderToStaticMarkup(
      <Etiqueta modelo="A4_65" codigo="B0000018" peca="Beca" barras imagens={IMAGENS} />,
    )
    expect(html).not.toContain('data-barras')
    expect(html).toContain('B0000018')
    expect(html).toContain(IMAGENS.qr)
  })

  it('sem imagens ainda mostra o texto (o código em texto é o plano B)', () => {
    const html = renderToStaticMarkup(
      <Etiqueta modelo="A4_33" codigo="AC-0412" peca="Capelo" barras />,
    )
    expect(html).toContain('AC-0412')
    expect(html).not.toContain('<img')
  })

  it('usa as medidas do modelo, em milímetros', () => {
    const html = renderToStaticMarkup(
      <Etiqueta modelo="A4_33" codigo="AC-0412" peca="Capelo" barras={false} />,
    )
    expect(html).toContain('width:63.5mm')
    expect(html).toContain('height:25.4mm')
  })
})

describe('FolhaDeEtiquetas', () => {
  const etiquetas = Array.from({ length: 22 }, (_, i) => ({
    chave: `k${i}`,
    codigo: `AC-${String(i + 100)}`,
    peca: 'Beca',
  }))

  it('divide em folhas com o tamanho da página e usa @page sem margem', () => {
    const html = renderToStaticMarkup(
      <FolhaDeEtiquetas
        modelo="A4_21"
        etiquetas={etiquetas}
        inicio={1}
        deslocamento={{ xMm: 0, yMm: 0 }}
        barras
        imagens={null}
        escala={0.42}
      />,
    )
    expect(html).toContain('@page { size: 210mm 297mm; margin: 0; }')
    expect(html).toContain('aria-label="Folha 1 de 2"')
    expect(html).toContain('aria-label="Folha 2 de 2"')
    // Primeira etiqueta da primeira folha, em milímetros.
    expect(html).toContain('left:7.25mm;top:15.15mm')
  })

  it('rolo: uma página do tamanho da etiqueta por unidade', () => {
    const html = renderToStaticMarkup(
      <FolhaDeEtiquetas
        modelo="ROLO"
        etiquetas={etiquetas.slice(0, 2)}
        inicio={1}
        deslocamento={{ xMm: 0, yMm: 0 }}
        barras
        imagens={null}
        escala={1}
      />,
    )
    expect(html).toContain('@page { size: 50mm 30mm; margin: 0; }')
    expect(html).toContain('aria-label="Folha 2 de 2"')
  })
})
