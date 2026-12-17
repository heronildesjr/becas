import { cn } from '@becas/ui'
import { APP_NOME } from '@/lib/app'

/** Marca só tipográfica: o nome do sistema em texto. */
export function Marca({ className }: { className?: string }) {
  return (
    <span className={cn('text-base font-semibold tracking-tight text-foreground', className)}>
      {APP_NOME}
    </span>
  )
}
