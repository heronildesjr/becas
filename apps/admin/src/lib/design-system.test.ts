import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { lerFontes, verificar } from '@becas/ui/testing'

const fontes = lerFontes(fileURLToPath(new URL('..', import.meta.url)), '/src')

describe('design system do admin', () => {
  it('lê as fontes do app', () => {
    const legiveis = Object.keys(fontes).filter((a) => !/\.test\./.test(a))
    expect(legiveis.length).toBeGreaterThanOrEqual(10)
  })

  it('cumpre as regras', () => {
    expect(verificar(fontes)).toEqual([])
  })
})
