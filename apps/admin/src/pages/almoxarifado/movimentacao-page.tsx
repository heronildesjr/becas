import { PageHeader } from '@becas/ui'
import { MovimentacaoPorLeitura } from '@/features/almoxarifado'

export function MovimentacaoPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Movimentação"
        description="Saídas, retornos e transferências em lote, por leitura de código"
      />
      <MovimentacaoPorLeitura />
    </div>
  )
}
