import { ROTULO_CONDICAO, type Condicao } from '@becas/shared'
import { Badge } from '@becas/ui'
import { VARIANTE_CONDICAO } from '../lib/badges'

/** Condição da peça em texto, nunca só por cor. */
export function CondicaoBadge({ condicao }: { condicao: Condicao }) {
  return <Badge variant={VARIANTE_CONDICAO[condicao]}>{ROTULO_CONDICAO[condicao]}</Badge>
}
