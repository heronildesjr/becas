import { useState } from 'react'
import { PageHeader, Tabs, TabsContent, TabsList, TabsTrigger } from '@becas/ui'
import { MovimentacaoPorLeitura, MovimentacaoPorQuantidade } from '@/features/almoxarifado'

export function MovimentacaoPage() {
  const [aba, setAba] = useState('leitura')
  return (
    <div className="space-y-6">
      <PageHeader
        title="Movimentação"
        description="Saídas, retornos e transferências: por leitura de código ou por quantidade"
      />
      {/* As duas abas ficam montadas: trocar de aba não apaga a lista de leitura (a câmera, porém, fecha ao sair da aba). */}
      <Tabs value={aba} onValueChange={setAba}>
        <TabsList aria-label="Modo de movimentação">
          <TabsTrigger value="leitura">Por leitura</TabsTrigger>
          <TabsTrigger value="quantidade">Por quantidade</TabsTrigger>
        </TabsList>
        <TabsContent value="leitura" forceMount className="data-[state=inactive]:hidden">
          <MovimentacaoPorLeitura ativa={aba === 'leitura'} />
        </TabsContent>
        <TabsContent value="quantidade" forceMount className="data-[state=inactive]:hidden">
          <MovimentacaoPorQuantidade />
        </TabsContent>
      </Tabs>
    </div>
  )
}
