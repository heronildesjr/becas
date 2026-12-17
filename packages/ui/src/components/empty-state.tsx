import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../lib/utils'

/** Estado vazio: ícone, título, texto de apoio e uma ação opcional. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon
  title: string
  description?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-3 py-6 text-center text-sm text-muted-foreground',
        className,
      )}
    >
      {Icon && (
        <span className="flex size-10 items-center justify-center rounded-md bg-muted">
          <Icon className="size-5" aria-hidden />
        </span>
      )}
      <div className="space-y-1">
        <p className="font-medium text-foreground">{title}</p>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  )
}
