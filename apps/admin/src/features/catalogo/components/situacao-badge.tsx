import { Badge } from '@becas/ui'

interface Props {
  ativo: boolean
  /**
   * Pais inativos ("ativo efetivo"): um registro ativo cujo tipo, modelo ou grade está
   * inativo some dos seletores. Ex.: `['modelo']` mostra "Modelo inativo" em texto.
   */
  inativoPor?: readonly string[]
}

/** Situação em texto, nunca só por cor. */
export function SituacaoBadge({ ativo, inativoPor = [] }: Props) {
  if (!ativo) return <Badge variant="neutral">Inativo</Badge>
  if (inativoPor.length === 0) return <Badge variant="success">Ativo</Badge>
  const motivo = inativoPor.join(' e ')
  return (
    <span className="inline-flex flex-col items-start gap-0.5">
      <Badge variant="warning">Ativo</Badge>
      <span className="text-xs text-muted-foreground">
        {motivo.charAt(0).toUpperCase() + motivo.slice(1)}{' '}
        {inativoPor.length > 1 ? 'inativos' : 'inativo'}
      </span>
    </span>
  )
}
