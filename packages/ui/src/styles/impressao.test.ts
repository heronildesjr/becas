import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const css = readFileSync(fileURLToPath(new URL('./theme.css', import.meta.url)), 'utf8')
const impressao = /@media print \{([\s\S]*?)\n\}\n/.exec(css)?.[1] ?? ''

describe('tema de impressão', () => {
  it('força os tokens claros também no tema escuro', () => {
    expect(impressao).toMatch(/:root,\s*\.dark \{/)
    expect(impressao).toContain('--background: oklch(1 0 0)')
    expect(impressao).toContain('--foreground: oklch(0 0 0)')
  })

  it('tira a sombra e zera as margens do body', () => {
    expect(impressao).toContain('--shadow-tint: oklch(0 0 0 / 0%)')
    expect(impressao).toMatch(/body \{[^}]*margin: 0/)
  })

  it('mantém as cores na impressão', () => {
    expect(impressao).toContain('print-color-adjust: exact')
  })

  it('tem o papel claro para a prévia da folha', () => {
    expect(css).toContain('@utility papel-claro')
  })

  it('tem o utilitário da área de impressão', () => {
    expect(css).toContain('@utility area-de-impressao')
  })
})
