import { ArrowLeft } from 'lucide-react'
import type { MouseEvent, ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button } from './ui/button'

/** Contêiner centralizado da página de detalhe. */
export function DetailPage({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-6xl space-y-4">{children}</div>
}

interface DetailHeaderProps {
  /** Destino do Voltar quando não há histórico do app (link direto, recarga). */
  backTo: string
  backLabel?: string
  title: ReactNode
  /** Metadados ao lado do título (badges, contagens). */
  meta?: ReactNode
  actions?: ReactNode
}

/**
 * Voltar, título, metadados e ações da página. O Voltar é sempre um link
 * para `backTo`; no clique, se a tela foi aberta a partir de outra do app,
 * volta pelo histórico (preserva filtros e página da lista). O histórico só
 * é lido no clique, nunca no render.
 */
export function DetailHeader({
  backTo,
  backLabel = 'Voltar',
  title,
  meta,
  actions,
}: DetailHeaderProps) {
  const navigate = useNavigate()

  function aoVoltar(evento: MouseEvent<HTMLAnchorElement>) {
    // O React Router numera as entradas do histórico em `idx`; 0 é a primeira.
    const estado = window.history.state as { idx?: number } | null
    if ((estado?.idx ?? 0) > 0) {
      evento.preventDefault()
      void navigate(-1)
    }
  }

  return (
    <div className="space-y-2">
      <Button variant="ghost" size="sm" className="-ml-2" asChild>
        <Link to={backTo} onClick={aoVoltar}>
          <ArrowLeft aria-hidden="true" className="size-4" />
          {backLabel}
        </Link>
      </Button>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h1 className="text-xl leading-tight font-semibold break-words">{title}</h1>
          {meta && (
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              {meta}
            </div>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  )
}
