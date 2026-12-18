import { ROTULO_STATUS_CONTAGEM, type StatusContagem } from '@becas/shared'
import { Badge } from '@becas/ui'
import { VARIANTE_STATUS_CONTAGEM } from '../lib/contagens'

/** Status da contagem em texto; a cor só reforça. */
export function StatusContagemBadge({ status }: { status: StatusContagem }) {
  return <Badge variant={VARIANTE_STATUS_CONTAGEM[status]}>{ROTULO_STATUS_CONTAGEM[status]}</Badge>
}
