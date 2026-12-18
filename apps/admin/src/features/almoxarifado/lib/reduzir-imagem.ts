import { LADO_MAXIMO_FOTO_PX, MAX_BYTES_FOTO } from '@becas/shared'

/** Qualidade do JPEG gerado (0 a 1). */
export const QUALIDADE_JPEG = 0.82

export const TIPO_FOTO_ENVIADA = 'image/jpeg'

export const MENSAGEM_FOTO_GRANDE =
  'A foto continua acima de 2 MB depois de reduzida. Escolha outra.'
export const MENSAGEM_FOTO_ILEGIVEL =
  'Não foi possível ler esta imagem. Use uma foto em JPEG, PNG ou WebP.'

export class ErroDeFoto extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ErroDeFoto'
  }
}

export interface Dimensoes {
  largura: number
  altura: number
}

/**
 * Tamanho depois da redução: o lado maior fica em `ladoMaximo` (1600 px), a proporção se mantém e
 * a imagem nunca é ampliada. Cada lado tem pelo menos 1 px.
 */
export function calcularDimensoes(
  largura: number,
  altura: number,
  ladoMaximo: number = LADO_MAXIMO_FOTO_PX,
): Dimensoes {
  const maior = Math.max(largura, altura)
  if (!(maior > 0)) return { largura: 1, altura: 1 }
  const escala = maior > ladoMaximo ? ladoMaximo / maior : 1
  return {
    largura: Math.max(1, Math.round(largura * escala)),
    altura: Math.max(1, Math.round(altura * escala)),
  }
}

/** A foto reduzida passa do limite de envio (2 MB)? */
export function excedeLimiteDeEnvio(bytes: number): boolean {
  return bytes > MAX_BYTES_FOTO
}

/** O arquivo escolhido é uma imagem? (A leitura do conteúdo é do navegador: HEIC, por exemplo, falha ali.) */
export function ehImagem(tipoMime: string): boolean {
  return tipoMime.startsWith('image/')
}

function paraBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolver) => canvas.toBlob(resolver, TIPO_FOTO_ENVIADA, QUALIDADE_JPEG))
}

/**
 * Reduz a foto no navegador antes do envio: desenha no canvas com o lado maior em 1600 px e
 * grava JPEG com qualidade 0,82. Recusa o que continuar acima de 2 MB. O EXIF de rotação é
 * aplicado na leitura, e o JPEG gerado não carrega metadados (sem GPS).
 */
export async function reduzirImagem(arquivo: File): Promise<Blob> {
  if (!ehImagem(arquivo.type)) throw new ErroDeFoto(MENSAGEM_FOTO_ILEGIVEL)
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(arquivo, { imageOrientation: 'from-image' })
  } catch {
    throw new ErroDeFoto(MENSAGEM_FOTO_ILEGIVEL)
  }
  try {
    const { largura, altura } = calcularDimensoes(bitmap.width, bitmap.height)
    const canvas = document.createElement('canvas')
    canvas.width = largura
    canvas.height = altura
    const contexto = canvas.getContext('2d')
    if (!contexto) throw new ErroDeFoto(MENSAGEM_FOTO_ILEGIVEL)
    // Fundo branco: PNG com transparência viraria preto no JPEG.
    contexto.fillStyle = 'white'
    contexto.fillRect(0, 0, largura, altura)
    contexto.drawImage(bitmap, 0, 0, largura, altura)
    const blob = await paraBlob(canvas)
    if (!blob) throw new ErroDeFoto(MENSAGEM_FOTO_ILEGIVEL)
    if (excedeLimiteDeEnvio(blob.size)) throw new ErroDeFoto(MENSAGEM_FOTO_GRANDE)
    return blob
  } finally {
    bitmap.close()
  }
}
