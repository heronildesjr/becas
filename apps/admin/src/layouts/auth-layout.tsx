import { ThemeToggle } from '@becas/ui'
import type { ReactNode } from 'react'
import { Marca } from './marca'

const PONTOS = [
  'Condição, local e histórico de cada peça.',
  'Becas completas montáveis e a peça que limita o total.',
  'Inventário conferido contra o sistema.',
]

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-svh grid-cols-1 lg:grid-cols-2">
      <aside className="hidden flex-col justify-between border-r bg-sidebar p-12 lg:flex">
        <Marca className="text-lg" />
        <div className="max-w-md space-y-8">
          <div className="space-y-5">
            <div className="h-1 w-12 bg-foreground" aria-hidden />
            <p className="text-3xl leading-tight font-semibold tracking-tight text-balance">
              O acervo de becas, peça por peça.
            </p>
          </div>
          <ul className="divide-y divide-border border-y text-sm text-muted-foreground">
            {PONTOS.map((ponto) => (
              <li key={ponto} className="py-3">
                {ponto}
              </li>
            ))}
          </ul>
        </div>
        <span aria-hidden />
      </aside>

      <div className="relative flex flex-col px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between lg:justify-end">
          <Marca className="lg:hidden" />
          <ThemeToggle />
        </div>
        <main className="flex flex-1 items-center justify-center py-8">
          <div className="w-full max-w-sm space-y-6">{children}</div>
        </main>
      </div>
    </div>
  )
}
