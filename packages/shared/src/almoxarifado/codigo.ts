import { z } from 'zod'

export const PREFIXO_CODIGO = 'B'

const FORMATO_ACEITO = /^[A-Z0-9][A-Z0-9-]{2,19}$/
const FORMATO_RESERVADO = /^B\d{7,}$/

/** Dígito verificador de Luhn: dobra um dígito sim, um não, começando pelo da direita. */
export function digitoVerificador(digitos: string): number {
  let soma = 0
  let dobrar = true
  for (let i = digitos.length - 1; i >= 0; i -= 1) {
    let valor = Number(digitos[i])
    if (dobrar) {
      valor *= 2
      if (valor > 9) valor -= 9
    }
    soma += valor
    dobrar = !dobrar
  }
  return (10 - (soma % 10)) % 10
}

/** `B` + número com 6 dígitos (cresce sozinho acima de 999999) + dígito verificador. */
export function gerarCodigo(numero: number): string {
  if (!Number.isInteger(numero) || numero < 1) {
    throw new RangeError('O número do código deve ser um inteiro positivo')
  }
  const digitos = String(numero).padStart(6, '0')
  return `${PREFIXO_CODIGO}${digitos}${digitoVerificador(digitos)}`
}

/** Formato dos códigos gerados pelo sistema: `B` e pelo menos 7 dígitos. */
export function ehFormatoReservado(codigo: string): boolean {
  return FORMATO_RESERVADO.test(codigo)
}

/** Formato reservado e dígito verificador conferido. */
export function codigoGeradoValido(codigo: string): boolean {
  if (!ehFormatoReservado(codigo)) return false
  const digitos = codigo.slice(PREFIXO_CODIGO.length, -1)
  return Number(codigo.slice(-1)) === digitoVerificador(digitos)
}

/** Apara, passa para maiúsculas e, se vier uma URL, fica com o último trecho do caminho. */
export function normalizarCodigo(texto: string): string {
  const aparado = texto.trim()
  if (!aparado.includes('/')) return aparado.toUpperCase()
  const semConsulta = aparado.replace(/[?#].*$/, '')
  const trechos = semConsulta.split('/').filter((trecho) => trecho !== '')
  return (trechos[trechos.length - 1] ?? '').trim().toUpperCase()
}

/** Qualquer código aceito na leitura, depois de normalizar. */
export const codigoSchema = z
  .string({ error: 'Informe o código' })
  .transform(normalizarCodigo)
  .pipe(
    z.string().regex(FORMATO_ACEITO, {
      error: 'Use de 3 a 20 letras maiúsculas, números ou hífen, sem espaços',
    }),
  )

/** Código que já está na etiqueta de uma peça do acervo: nunca no formato reservado. */
export const codigoLegadoSchema = codigoSchema.refine((codigo) => !ehFormatoReservado(codigo), {
  error: 'Formato reservado aos códigos gerados pelo sistema',
})
