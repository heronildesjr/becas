import { z } from 'zod'

export const MAX_CENTAVOS = 99_999_999

export const centavosSchema = z
  .number({ error: 'Informe um valor' })
  .int({ error: 'Valor inválido' })
  .min(0, { error: 'O valor não pode ser negativo' })
  .max(MAX_CENTAVOS, { error: 'Valor alto demais' })

/**
 * "85", "85,5", "1.250,00" ou "85.50" viram centavos; vazio vira null; inválido devolve undefined.
 * Com vírgula, o ponto é separador de milhar. Só com ponto, vale como decimal quando restam
 * 1 ou 2 dígitos depois dele e como milhar quando restam grupos de 3 ("1.250" é 1250 reais).
 */
export function centavosDeTexto(texto: string): number | null | undefined {
  const limpo = texto.replace(/^\s*R\$/i, '').replace(/\s+/g, '')
  if (limpo === '') return null
  let inteiro: string
  let decimal = ''
  if (limpo.includes(',')) {
    const partes = limpo.split(',')
    if (partes.length !== 2) return undefined
    const [parteInteira = '', parteDecimal = ''] = partes
    if (!/^\d{1,3}(\.\d{3})+$|^\d+$/.test(parteInteira)) return undefined
    inteiro = parteInteira.replaceAll('.', '')
    decimal = parteDecimal
  } else if (/^\d{1,3}(\.\d{3})+$/.test(limpo)) {
    inteiro = limpo.replaceAll('.', '')
  } else if (limpo.includes('.')) {
    const partes = limpo.split('.')
    if (partes.length !== 2) return undefined
    const [parteInteira = '', parteDecimal = ''] = partes
    if (!/^\d+$/.test(parteInteira)) return undefined
    inteiro = parteInteira
    decimal = parteDecimal
  } else {
    inteiro = limpo
  }
  if (!/^\d+$/.test(inteiro)) return undefined
  if (decimal !== '' && !/^\d{1,2}$/.test(decimal)) return undefined
  const centavos = Number(inteiro) * 100 + Number(decimal.padEnd(2, '0'))
  if (!Number.isSafeInteger(centavos) || centavos > MAX_CENTAVOS) return undefined
  return centavos
}

/** 8550 vira "R$ 85,50"; null vira "-". */
export function formatarCentavos(valor: number | null): string {
  if (valor === null) return '-'
  const reais = Math.trunc(valor / 100)
  const centavos = String(Math.abs(valor % 100)).padStart(2, '0')
  const milhar = String(reais).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `R$ ${milhar},${centavos}`
}
