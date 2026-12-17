import { z } from 'zod'
import { FUSO } from './constantes'

function existeNoCalendario(texto: string): boolean {
  const casou = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto)
  if (!casou) return false
  const ano = Number(casou[1])
  const mes = Number(casou[2])
  const dia = Number(casou[3])
  const data = new Date(Date.UTC(ano, mes - 1, dia))
  return (
    data.getUTCFullYear() === ano && data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia
  )
}

/** "YYYY-MM-DD" que existe no calendário. */
export const dataSchema = z
  .string({ error: 'Informe a data' })
  .refine(existeNoCalendario, { error: 'Data inválida' })

/** Data de hoje no fuso do negócio (FUSO), como "YYYY-MM-DD". */
export function hojeNoFuso(agora: Date = new Date()): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: FUSO,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(agora)
  const valor = (tipo: string): string => partes.find((p) => p.type === tipo)?.value ?? ''
  return `${valor('year')}-${valor('month')}-${valor('day')}`
}
