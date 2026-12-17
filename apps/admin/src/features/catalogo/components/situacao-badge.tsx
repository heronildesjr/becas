import { Badge } from '@becas/ui'

/** Situação em texto, nunca só por cor. */
export function SituacaoBadge({ ativo }: { ativo: boolean }) {
  return ativo ? <Badge variant="success">Ativo</Badge> : <Badge variant="neutral">Inativo</Badge>
}
