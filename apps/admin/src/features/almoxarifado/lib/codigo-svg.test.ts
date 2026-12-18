import { describe, expect, it } from 'vitest'
import { carregarGerador } from './codigo-svg'

/** Menor coordenada x desenhada (descontada a meia espessura do traço): onde começa o primeiro módulo. */
function margemEmPx(svg: string): number {
  const bordas: number[] = []
  for (const caminho of svg.matchAll(/<path ([^>]*)>/g)) {
    const atributos = caminho[1] ?? ''
    const traco = Number(/stroke-width="([\d.]+)"/.exec(atributos)?.[1] ?? 0)
    const d = /\bd="([^"]+)"/.exec(atributos)?.[1] ?? ''
    for (const m of d.matchAll(/[ML](\d+(?:\.\d+)?) /g)) bordas.push(Number(m[1]) - traco / 2)
  }
  expect(bordas.length).toBeGreaterThan(0)
  return Math.min(...bordas)
}

describe('margem de silêncio dos códigos', () => {
  it('o QR tem 4 módulos livres de cada lado (módulo de 8 px)', async () => {
    const gerador = await carregarGerador()
    expect(margemEmPx(gerador.qr('AC-0420')) / 8).toBeGreaterThanOrEqual(4)
  })

  it('o Code 128 tem 10 módulos livres de cada lado (módulo de 2 px)', async () => {
    const gerador = await carregarGerador()
    expect(margemEmPx(gerador.barras('AC-0420')) / 2).toBeGreaterThanOrEqual(10)
  })
})
