import { createHmac, timingSafeEqual } from 'node:crypto'

/** Validade das URLs de leitura das fotos. */
export const VALIDADE_URL_SEGUNDOS = 15 * 60

function calcular(id: string, expiraEm: number, segredo: string): string {
  return createHmac('sha256', segredo).update(`${id}.${expiraEm}`).digest('hex')
}

/** `?exp=<epoch em segundos>&sig=<hmac>` da URL de leitura de um arquivo. */
export function assinarUrl(
  id: string,
  segredo: string,
  agoraMs: number = Date.now(),
  validadeSegundos: number = VALIDADE_URL_SEGUNDOS,
): string {
  const expiraEm = Math.floor(agoraMs / 1000) + validadeSegundos
  return `/api/arquivos/${id}/conteudo?exp=${expiraEm}&sig=${calcular(id, expiraEm, segredo)}`
}

/** Confere a assinatura em tempo constante e a validade. Qualquer defeito vale falso. */
export function assinaturaValida(
  id: string,
  expiraEm: number,
  assinatura: string,
  segredo: string,
  agoraMs: number = Date.now(),
): boolean {
  if (!Number.isInteger(expiraEm) || expiraEm * 1000 < agoraMs) return false
  const esperada = Buffer.from(calcular(id, expiraEm, segredo), 'hex')
  const recebida = Buffer.from(assinatura, 'hex')
  return recebida.length === esperada.length && timingSafeEqual(recebida, esperada)
}
