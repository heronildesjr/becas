import { CircleCheck, CircleDashed } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ErroCarga, Skeleton } from '@becas/ui'
import { useResumoCatalogo } from '../api/consultas.api'
import { montarPassos, type Passo } from '../lib/passos'
import { usePodeEscrever } from '../lib/use-pode-escrever'

function PassoLinha({ passo }: { passo: Passo }) {
  const pode = usePodeEscrever(passo.recurso)
  const acao = pode ? (passo.feito ? 'Abrir' : 'Cadastrar') : 'Ver'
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
      <Link
        to={passo.para}
        aria-label={`${acao}: ${passo.nome}`}
        className="inline-flex min-h-6 min-w-6 items-center justify-center text-sm font-medium underline underline-offset-4"
      >
        {acao}
      </Link>
    </li>
  )
}

/**
 * Os quatro primeiros passos do catálogo, com a contagem real. Os passos de outras áreas
 * (`children`, itens de lista) entram na sequência.
 */
export function PrimeirosPassos({ children }: { children?: ReactNode }) {
  const { data, isLoading, isError } = useResumoCatalogo()

  if (isError)
    return (
      <ErroCarga className="max-w-2xl" mensagem="Não foi possível carregar o resumo do catálogo." />
    )
  if (isLoading || !data) {
    return (
      <div
        role="status"
        aria-label="Carregando os primeiros passos"
        className="max-w-2xl space-y-2 rounded-lg border bg-card p-4 shadow-card"
      >
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    )
  }
  return (
    <ol className="max-w-2xl divide-y rounded-lg border bg-card shadow-card">
      {montarPassos(data).map((passo) => (
        <PassoLinha key={passo.numero} passo={passo} />
      ))}
      {children}
    </ol>
  )
}
