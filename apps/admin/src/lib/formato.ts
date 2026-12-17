import { FUSO } from '@becas/shared'

const dataHora = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: FUSO,
})

const data = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: FUSO })

/** Data e hora no fuso do negócio; sem valor, hífen. */
export function formatarDataHora(iso: string | null): string {
  return iso ? dataHora.format(new Date(iso)) : '-'
}

export function formatarData(iso: string | null): string {
  return iso ? data.format(new Date(iso)) : '-'
}
