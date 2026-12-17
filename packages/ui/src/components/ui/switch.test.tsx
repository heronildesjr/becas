import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Switch } from './switch'

describe('Switch', () => {
  it('tem o papel switch e reflete o estado ligado', () => {
    const html = renderToStaticMarkup(<Switch checked aria-label="Só com saldo" />)
    expect(html).toContain('role="switch"')
    expect(html).toContain('aria-checked="true"')
    expect(html).toContain('data-state="checked"')
    expect(html).toContain('aria-label="Só com saldo"')
  })

  it('reflete o estado desligado', () => {
    const html = renderToStaticMarkup(<Switch checked={false} aria-label="x" />)
    expect(html).toContain('aria-checked="false"')
    expect(html).toContain('data-state="unchecked"')
  })

  it('pode ser desabilitado', () => {
    const html = renderToStaticMarkup(<Switch checked={false} disabled aria-label="x" />)
    expect(html).toMatch(/<button[^>]*disabled=""/)
    expect(html).toContain('data-disabled')
  })

  it('o polegar acompanha o estado', () => {
    const html = renderToStaticMarkup(<Switch checked aria-label="x" />)
    expect(html).toContain('data-slot="switch-thumb"')
  })
})
