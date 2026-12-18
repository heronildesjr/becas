import { SearchX } from 'lucide-react'
import { Link } from 'react-router'
import { Button, EmptyState } from '@becas/ui'

export function NaoEncontradaPage() {
  return (
    <EmptyState
      className="py-16"
      icon={SearchX}
      title="Página não encontrada"
      titleAs="h1"
      description="O endereço não existe ou foi movido."
      action={
        <Button asChild variant="outline">
          <Link to="/">Ir para o início</Link>
        </Button>
      }
    />
  )
}
