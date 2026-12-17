import { Link } from 'react-router'
import { Button, PageHeader } from '@becas/ui'
import { useAuth } from '@/features/auth'
import { PrimeirosPassos } from '@/features/catalogo'

export function InicioPage() {
  const { usuario } = useAuth()

  return (
    <div className="space-y-6">
      <PageHeader
        title="Início"
        description="Primeiros passos do almoxarifado"
        actions={
          usuario?.papel === 'ADMIN' ? (
            <Button asChild variant="outline">
              <Link to="/usuarios">Cadastrar equipe</Link>
            </Button>
          ) : undefined
        }
      />
      <PrimeirosPassos />
    </div>
  )
}
