import { ShieldAlert } from 'lucide-react'
import { Link } from 'react-router'
import { Button, EmptyState } from '@becas/ui'

export function SemAcessoPage() {
  return (
    <EmptyState
      className="py-16"
      icon={ShieldAlert}
      title="Sem acesso a esta página"
      titleAs="h1"
      description="O seu papel não tem permissão para abrir esta área. Fale com um administrador se precisar dela."
      action={
        <Button asChild variant="outline">
          <Link to="/">Ir para o início</Link>
        </Button>
      }
    />
  )
}
