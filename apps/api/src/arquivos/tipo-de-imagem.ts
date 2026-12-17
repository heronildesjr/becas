import type { TipoFoto } from '@becas/shared'

const ASSINATURA_PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

function comecaCom(bytes: Uint8Array, assinatura: readonly number[], deslocamento = 0): boolean {
  if (bytes.length < deslocamento + assinatura.length) return false
  return assinatura.every((byte, i) => bytes[deslocamento + i] === byte)
}

const texto = (bytes: Uint8Array, de: number, ate: number): string =>
  String.fromCharCode(...bytes.slice(de, ate))

/** Reconhece JPEG, PNG e WebP pelos primeiros bytes, sem confiar no tipo declarado. */
export function tipoDeImagem(bytes: Uint8Array): TipoFoto | null {
  if (comecaCom(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg'
  if (comecaCom(bytes, ASSINATURA_PNG)) return 'image/png'
  if (bytes.length >= 12 && texto(bytes, 0, 4) === 'RIFF' && texto(bytes, 8, 12) === 'WEBP') {
    return 'image/webp'
  }
  return null
}

export const EXTENSAO_DA_FOTO: Record<TipoFoto, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}
