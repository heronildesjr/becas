import { z } from 'zod'

/** Remove espaços das pontas e colapsa os espaços internos. */
export function normalizarEspacos(texto: string): string {
  return texto.trim().replace(/\s+/g, ' ')
}

/**
 * Chave de unicidade de texto: espaços normalizados, sem acento e em minúsculas.
 * "Azul  Royal", "azul royal" e "AZUL ROYAL" têm a mesma chave.
 */
export function chaveTexto(texto: string): string {
  return normalizarEspacos(texto).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

interface OpcoesTexto {
  min: number
  max: number
  /** Mensagem para texto vazio ou curto demais. */
  vazio: string
  /** Mensagem para texto longo demais. */
  longo: string
}

/** Texto com espaços normalizados, mínimo e máximo. */
export function textoSchema({ min, max, vazio, longo }: OpcoesTexto) {
  return z
    .string({ error: vazio })
    .transform(normalizarEspacos)
    .pipe(z.string().min(min, { error: vazio }).max(max, { error: longo }))
}

/** Texto opcional: vazio vira `null`; acima do máximo é recusado. */
export function textoOpcionalSchema(max: number, longo: string) {
  return z
    .string()
    .transform(normalizarEspacos)
    .pipe(z.string().max(max, { error: longo }))
    .transform((texto) => (texto === '' ? null : texto))
    .nullable()
}
