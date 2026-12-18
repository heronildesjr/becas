import type { ReactNode } from 'react'
import { cn } from '../lib/utils'

/** Cabeçalho de página: h1, descrição curta e ações à direita. */
export function PageHeader({
  title,
  description,
  actions,
  className,
  tituloId,
}: {
  title: string
  description?: string
  actions?: ReactNode
  className?: string
  /** Id do h1; com ele o título aceita foco por script, para onde a página leva o foco. */
  tituloId?: string
}) {
  return (
    <header className={cn('flex flex-wrap items-start justify-between gap-3', className)}>
      <div className="min-w-0 space-y-1">
        <h1
          id={tituloId}
          tabIndex={tituloId ? -1 : undefined}
          className="text-2xl font-semibold tracking-tight outline-none"
        >
          {title}
        </h1>
        {description && <p className="text-sm text-pretty text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}
