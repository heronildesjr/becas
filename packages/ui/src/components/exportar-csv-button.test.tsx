import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ExportarCsvButton, nomeComData } from './exportar-csv-button'

describe('nomeComData', () => {
  it('junta a base limpa, a data e a extensão', () => {
    expect(nomeComData('unidades', '2026-12-18')).toBe('unidades-2026-12-18.csv')
    expect(nomeComData('Painel: condição', '2026-12-18')).toBe('painel-condicao-2026-12-18.csv')
    expect(nomeComData('Divergências da contagem 12', '2026-01-05')).toBe(
      'divergencias-da-contagem-12-2026-01-05.csv',
    )
  })

  it('não repete a extensão e não deixa base vazia', () => {
    expect(nomeComData('saldos.csv', '2026-12-18')).toBe('saldos-2026-12-18.csv')
    expect(nomeComData(' --- ', '2026-12-18')).toBe('exportacao-2026-12-18.csv')
  })
})

describe('ExportarCsvButton', () => {
  const gerar = () => '﻿A\r\n'

  it('botão de contorno com ícone decorativo e texto', () => {
    const html = renderToStaticMarkup(<ExportarCsvButton nomeArquivo="painel" gerar={gerar} />)
    expect(html).toMatch(/^<button [^>]*type="button"/)
    expect(html).toContain('data-variant="outline"')
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"/)
    expect(html).toContain('Exportar CSV')
    expect(html).not.toContain('disabled=""')
  })

  it('aceita outro rótulo e desabilitado', () => {
    const html = renderToStaticMarkup(
      <ExportarCsvButton nomeArquivo="x" gerar={gerar} rotulo="Exportar divergências" disabled />,
    )
    expect(html).toContain('Exportar divergências')
    expect(html).toContain('disabled=""')
  })

  it('com alvo, o nome acessível diz o que exporta (F3-UI-05)', () => {
    const html = renderToStaticMarkup(
      <ExportarCsvButton nomeArquivo="x" gerar={gerar} alvo="Distribuição por condição" />,
    )
    expect(html).toContain('aria-label="Exportar CSV de Distribuição por condição"')
  })
})
