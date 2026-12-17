import { describe, expect, it } from 'vitest'
import { tipoDeImagem } from './tipo-de-imagem'

const bytes = (...valores: number[]) => Uint8Array.from(valores)
const ascii = (texto: string) => [...texto].map((c) => c.charCodeAt(0))

describe('tipoDeImagem', () => {
  it('reconhece JPEG, PNG e WebP', () => {
    expect(tipoDeImagem(bytes(0xff, 0xd8, 0xff, 0xe0, 0, 0x10))).toBe('image/jpeg')
    expect(tipoDeImagem(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0))).toBe(
      'image/png',
    )
    expect(
      tipoDeImagem(bytes(...ascii('RIFF'), 1, 2, 3, 4, ...ascii('WEBP'), ...ascii('VP8 '))),
    ).toBe('image/webp')
  })

  it('recusa PDF, texto, GIF e WAV (que também começa com RIFF)', () => {
    expect(tipoDeImagem(bytes(...ascii('%PDF-1.7')))).toBeNull()
    expect(tipoDeImagem(bytes(...ascii('olá, mundo')))).toBeNull()
    expect(tipoDeImagem(bytes(...ascii('GIF89a')))).toBeNull()
    expect(tipoDeImagem(bytes(...ascii('RIFF'), 1, 2, 3, 4, ...ascii('WAVE')))).toBeNull()
  })

  it('recusa arquivo vazio ou curto demais', () => {
    expect(tipoDeImagem(new Uint8Array())).toBeNull()
    expect(tipoDeImagem(bytes(0xff, 0xd8))).toBeNull()
    expect(tipoDeImagem(bytes(0x89, 0x50, 0x4e))).toBeNull()
    expect(tipoDeImagem(bytes(...ascii('RIFF'), 1, 2))).toBeNull()
  })
})
