import { CircleCheck, CircleDashed } from 'lucide-react'
import { Link } from 'react-router'
import { Skeleton } from '@becas/ui'
import { useResumoAlmoxarifado } from '../api/resumo.api'
import { montarPassosDoAlmoxarifado, type PassoDoAlmoxarifado } from '../lib/passos-almoxarifado'
import { usePodeNoAlmoxarifado } from '../lib/use-pode-no-almoxarifado'

function Linha({ passo }: { passo: PassoDoAlmoxarifado }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
      <span
        aria-hidden
        className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-sm font-semibold"
      >
        {passo.numero}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{passo.nome}</p>
        <p className="text-sm text-muted-foreground">{passo.contagem}</p>
      </div>
      <span
        className={
          passo.feito
            ? 'inline-flex items-center gap-1.5 text-sm font-medium'
            : 'inline-flex items-center gap-1.5 text-sm text-muted-foreground'
        }
      >
        {passo.feito ? (
          <CircleCheck className="size-4" aria-hidden />
        ) : (
          <CircleDashed className="size-4" aria-hidden />
        )}
        {passo.feito ? 'Feito' : 'Pendente'}
      </span>
      {passo.para !== null && (
        <Link
          to={passo.para}
          aria-label={`${passo.acao}: ${passo.nome}`}
          className="inline-flex min-h-6 min-w-6 items-center justify-center text-sm font-medium underline underline-offset-4"
        >
          {passo.acao}
        </Link>
      )}
    </li>
  )
}

/** Passos 5 e 6 do Início (locais e primeiro lote), como itens da lista de primeiros passos. */
export function PassosDoAlmoxarifado() {
  const { data, isLoading, isError } = useResumoAlmoxarifado()
  const operar = usePodeNoAlmoxarifado('operar')

  if (isError) {
    return (
      <li role="alert" className="px-4 py-3 text-sm text-destructive">
        Não foi possível carregar o resumo do almoxarifado.
      </li>
    )
  }
  if (isLoading || !data) {
    return (
      <li role="status" aria-label="Carregando os passos do almoxarifado" className="px-4 py-3">
        <Skeleton className="h-12 w-full" />
      </li>
    )
  }
  return (
    <>
      {montarPassosDoAlmoxarifado(data, { operar }).map((passo) => (
        <Linha key={passo.numero} passo={passo} />
      ))}
    </>
  )
}
