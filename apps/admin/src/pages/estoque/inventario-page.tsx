import { DetailHeader, DetailPage } from '@becas/ui'

export function InventarioPage() {
  return (
    <DetailPage>
      <DetailHeader backTo="/estoque/inventarios" backLabel="Inventários" title="Contagem" />
    </DetailPage>
  )
}
