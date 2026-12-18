import { Link } from 'react-router'
import { Button, PageHeader } from '@becas/ui'
import { PassosDoAlmoxarifado } from '@/features/almoxarifado/components/passos-do-almoxarifado'
import { useAuth } from '@/features/auth'
import { PrimeirosPassos } from '@/features/catalogo/components/primeiros-passos'
import { ResumoDoEstoque } from '@/features/estoque/components/resumo-do-estoque'

export function InicioPage() {
  const { usuario } = useAuth()

  return (
    <div className="space-y-6">
      <PageHeader
        title="Início"
        description="Resumo do estoque e primeiros passos do almoxarifado"
        actions={
          usuario?.papel === 'ADMIN' ? (
            <Button asChild variant="outline">
              <Link to="/usuarios">Cadastrar equipe</Link>
            </Button>
          ) : undefined
        }
      />
      <ResumoDoEstoque />
      <PrimeirosPassos>
        <PassosDoAlmoxarifado />
      </PrimeirosPassos>
    </div>
  )
}
