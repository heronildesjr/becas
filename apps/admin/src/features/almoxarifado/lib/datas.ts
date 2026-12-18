/** "2026-12-01" vira "01/12/2026" sem passar por `Date` (o fuso não pode mudar o dia). Vazio vira hífen. */
export function formatarDataCivil(data: string | null | undefined): string {
  const casou = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data ?? '')
  if (casou === null) return '-'
  return `${casou[3] ?? ''}/${casou[2] ?? ''}/${casou[1] ?? ''}`
}
