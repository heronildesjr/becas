import { ROTULO_STATUS, type StatusUnidade } from '@becas/shared'
import { Badge } from '@becas/ui'
import { VARIANTE_STATUS } from '../lib/badges'

/** Status da peça em texto. A baixada fica atenuada: já saiu do acervo. */
export function StatusBadge({ status }: { status: StatusUnidade }) {
  return (
    <Badge
      variant={VARIANTE_STATUS[status]}
      className={status === 'BAIXADA' ? 'text-muted-foreground' : undefined}
    >
      {ROTULO_STATUS[status]}
    </Badge>
  )
}
