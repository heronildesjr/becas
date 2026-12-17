import { TriangleAlert } from 'lucide-react'
import { Button, EmptyState } from '@becas/ui'

export function ErroPage() {
  return (
    <EmptyState
      className="py-16"
      icon={TriangleAlert}
      title="Algo deu errado"
      description="Não foi possível mostrar esta tela. Recarregue a página; se o problema continuar, avise um administrador."
      action={
        <Button variant="outline" onClick={() => window.location.reload()}>
          Recarregar a página
        </Button>
      }
    />
  )
}
