import { PageHeader, Tabs, TabsContent, TabsList, TabsTrigger } from '@becas/ui'
import { MovimentacaoPorLeitura, MovimentacaoPorQuantidade } from '@/features/almoxarifado'

export function MovimentacaoPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Movimentação"
        description="Saídas, retornos e transferências: por leitura de código ou por quantidade"
      />
      {/* As duas abas ficam montadas: trocar de aba não apaga a lista de leitura. */}
      <Tabs defaultValue="leitura">
        <TabsList aria-label="Modo de movimentação">
          <TabsTrigger value="leitura">Por leitura</TabsTrigger>
          <TabsTrigger value="quantidade">Por quantidade</TabsTrigger>
        </TabsList>
        <TabsContent value="leitura" forceMount className="data-[state=inactive]:hidden">
          <MovimentacaoPorLeitura />
        </TabsContent>
        <TabsContent value="quantidade" forceMount className="data-[state=inactive]:hidden">
          <MovimentacaoPorQuantidade />
        </TabsContent>
      </Tabs>
    </div>
  )
}
