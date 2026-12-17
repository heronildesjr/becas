import { Boxes } from 'lucide-react'
import { Link } from 'react-router'
import { Button, EmptyState, PageHeader } from '@becas/ui'
import { useAuth } from '@/features/auth'

export function InicioPage() {
  const { usuario } = useAuth()

  return (
    <div className="space-y-6">
      <PageHeader title="Início" description="Resumo do almoxarifado" />
      <div className="rounded-lg border bg-card shadow-card">
        <EmptyState
          className="py-16"
          icon={Boxes}
          title="Almoxarifado ainda sem peças"
          description="Quando o catálogo e as peças forem cadastrados, o resumo do estoque aparece aqui."
          action={
            usuario?.papel === 'ADMIN' ? (
              <Button asChild variant="outline">
                <Link to="/usuarios">Cadastrar equipe</Link>
              </Button>
            ) : undefined
          }
        />
      </div>
    </div>
  )
}
