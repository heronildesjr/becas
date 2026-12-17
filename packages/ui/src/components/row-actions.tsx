import type { LucideIcon } from 'lucide-react'
import { cn } from '../lib/utils'
import { Button } from './ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip'

/** Ordem fixa das ações de linha; destrutivas ficam no fim. */
export const ORDEM_ACOES = [
  'visualizar',
  'editar',
  'duplicar',
  'historico',
  'extra',
  'alternar',
  'excluir',
] as const

export type TipoAcao = (typeof ORDEM_ACOES)[number]

export type RowAction = {
  /** Define a posição na linha; quem chama não controla a ordem. */
  tipo: TipoAcao
  label: string
  icon: LucideIcon
  onClick: () => void
  /** Ação destrutiva (Excluir, Desativar, Revogar): ícone na cor de erro. */
  destructive?: boolean
  disabled?: boolean
  /** Oculta a ação para este registro (ex.: "Ativar" quando já está ativo). */
  hidden?: boolean
}

/** Ações visíveis na ordem fixa do projeto (estável entre ações do mesmo tipo). */
export function ordenarAcoes(actions: RowAction[]): RowAction[] {
  return actions
    .filter((a) => !a.hidden)
    .map((a, i) => ({ a, i }))
    .sort((x, y) => ORDEM_ACOES.indexOf(x.a.tipo) - ORDEM_ACOES.indexOf(y.a.tipo) || x.i - y.i)
    .map(({ a }) => a)
}

/**
 * Coluna de ações das listagens: um botão de ícone por ação, com tooltip e
 * aria-label. A ordem é garantida aqui: Visualizar, Editar, Duplicar,
 * Histórico, extras, Ativar ou Desativar e Excluir.
 */
export function RowActions({ actions, className }: { actions: RowAction[]; className?: string }) {
  const visiveis = ordenarAcoes(actions)
  if (visiveis.length === 0) return null
  return (
    <div className={cn('flex items-center justify-end gap-0.5', className)}>
      {visiveis.map((a) => (
        <Tooltip key={`${a.tipo}:${a.label}`}>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={a.label}
              disabled={a.disabled}
              className={cn(
                'size-8',
                a.destructive && 'text-destructive hover:bg-destructive/12 hover:text-destructive',
              )}
              onClick={(e) => {
                e.stopPropagation()
                a.onClick()
              }}
            >
              <a.icon className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{a.label}</TooltipContent>
        </Tooltip>
      ))}
    </div>
  )
}
