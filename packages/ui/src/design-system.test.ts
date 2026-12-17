import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  EXEMPLOS_ACUSADOS,
  EXEMPLOS_LIMPOS,
  REGRAS,
  lerFontes,
  verificar,
} from './testing/design-system'

const fontes = lerFontes(fileURLToPath(new URL('.', import.meta.url)), '/src')

function acusadas(exemplo: string): string[] {
  return verificar({ 'exemplo.tsx': `<div className="${exemplo}" />\n${exemplo}` }).map((a) =>
    a.slice(a.indexOf(' ') + 1),
  )
}

describe('regras do design system (autoteste)', () => {
  it.each(EXEMPLOS_ACUSADOS)('acusa %s como %s', (exemplo, regra) => {
    expect(acusadas(exemplo)).toContain(regra)
  })

  it.each(EXEMPLOS_LIMPOS)('não acusa %s', (exemplo) => {
    expect(acusadas(exemplo)).toEqual([])
  })

  it('ignora arquivos de teste e a pasta testing', () => {
    expect(
      verificar({ '/src/a.test.tsx': 'bg-red-500', '/src/testing/x.ts': 'bg-red-500' }),
    ).toEqual([])
  })

  it('tem as oito regras', () => {
    expect(REGRAS).toHaveLength(8)
  })
})

describe('design system do @becas/ui', () => {
  it('lê as fontes do pacote', () => {
    expect(Object.keys(fontes).length).toBeGreaterThanOrEqual(45)
  })

  it('cumpre as regras', () => {
    expect(verificar(fontes)).toEqual([])
  })
})
