import { useState } from 'react'
import { Link } from 'react-router'
import { Button, PageHeader } from '@becas/ui'
import { useResumoAlmoxarifado } from '@/features/almoxarifado/api/resumo.api'
import { PassosDoAlmoxarifado } from '@/features/almoxarifado/components/passos-do-almoxarifado'
import { montarPassosDoAlmoxarifado } from '@/features/almoxarifado/lib/passos-almoxarifado'
import { usePodeNoAlmoxarifado } from '@/features/almoxarifado/lib/use-pode-no-almoxarifado'
import { useAuth } from '@/features/auth'
import { useResumoCatalogo } from '@/features/catalogo/api/consultas.api'
import { PrimeirosPassos } from '@/features/catalogo/components/primeiros-passos'
import { montarPassos } from '@/features/catalogo/lib/passos'
import { ResumoDoEstoque } from '@/features/estoque/components/resumo-do-estoque'

/** Todos os seis passos feitos? Enquanto carrega (ou se falhar), não. */
function usePassosConcluidos(): boolean {
  const catalogo = useResumoCatalogo()
  const almoxarifado = useResumoAlmoxarifado()
  const operar = usePodeNoAlmoxarifado('operar')
  if (!catalogo.data || !almoxarifado.data) return false
  return (
    montarPassos(catalogo.data).every((p) => p.feito) &&
    montarPassosDoAlmoxarifado(almoxarifado.data, { operar }).every((p) => p.feito)
  )
}

/**
 * Primeiros passos com título próprio. Concluídos, recolhem numa linha com "Ver": a lista não
 * ocupa metade do Início sem pedir nada (F3-INICIO-01, F3-INICIO-04).
 */
function SecaoPrimeirosPassos() {
  const concluidos = usePassosConcluidos()
  const [aberto, setAberto] = useState(false)
  return (
    <section aria-labelledby="primeiros-passos" className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 id="primeiros-passos" className="text-base font-semibold">
          Primeiros passos
        </h2>
        {concluidos && (
          <>
            <span className="text-sm text-muted-foreground">Todos concluídos.</span>
            <Button
              type="button"
              variant="link"
              className="h-auto p-0 pointer-coarse:min-h-10"
              aria-expanded={aberto}
              aria-controls="lista-primeiros-passos"
              onClick={() => setAberto((a) => !a)}
            >
              {aberto ? 'Esconder' : 'Ver'}
            </Button>
          </>
        )}
      </div>
      {(!concluidos || aberto) && (
        <div id="lista-primeiros-passos">
          <PrimeirosPassos>
            <PassosDoAlmoxarifado />
          </PrimeirosPassos>
        </div>
      )}
    </section>
  )
}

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
      <SecaoPrimeirosPassos />
    </div>
  )
}
