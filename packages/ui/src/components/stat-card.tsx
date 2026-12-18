import { TriangleAlert, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from '../lib/utils'
import { Card, CardContent } from './ui/card'
import { Skeleton } from './ui/skeleton'

export type EstadoStatCard = 'normal' | 'atencao'

export interface StatCardProps {
  titulo: string
  /** O número em destaque, já formatado quando precisa ("R$ 1.250,00", "12"). */
  valor: ReactNode
  /** Legenda abaixo do número ("de 40 peças no acervo"). */
  descricao?: string
  icone?: LucideIcon
  /** Torna o cartão inteiro um link. */
  href?: string
  /** `atencao` usa o token `warning`, sempre com ícone e texto, nunca só a cor. */
  estado?: EstadoStatCard
  /** Texto escrito ao lado do ícone de atenção. */
  textoAtencao?: string
  /** Mostra o esqueleto no lugar do número e da legenda. */
  carregando?: boolean
  className?: string
}

/** Número de painel: título, valor em destaque, legenda e link opcional no cartão inteiro. */
export function StatCard({
  titulo,
  valor,
  descricao,
  icone: Icone,
  href,
  estado = 'normal',
  textoAtencao = 'Precisa de atenção',
  carregando = false,
  className,
}: StatCardProps) {
  const atencao = estado === 'atencao'
  const cartao = (
    <Card
      size="sm"
      data-estado={estado}
      aria-busy={carregando || undefined}
      className={cn(
        'h-full',
        href && 'transition-colors group-hover/stat:border-foreground/30',
        className,
      )}
    >
      <CardContent className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2 text-muted-foreground">
          <p className="truncate text-xs font-medium">{titulo}</p>
          {Icone && <Icone className="size-4 shrink-0" aria-hidden />}
        </div>
        {carregando ? (
          <>
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-4 w-32" />
            <span className="sr-only">Carregando {titulo}</span>
          </>
        ) : (
          <>
            <p className="text-2xl leading-tight font-semibold tracking-tight tabular-nums">
              {valor}
            </p>
            {atencao && (
              <p className="flex items-center gap-1 text-xs font-medium text-warning">
                <TriangleAlert className="size-3.5 shrink-0" aria-hidden />
                {textoAtencao}
              </p>
            )}
            {descricao && <p className="text-xs text-muted-foreground">{descricao}</p>}
          </>
        )}
      </CardContent>
    </Card>
  )
  if (!href) return cartao
  return (
    <Link
      to={href}
      className="group/stat block h-full rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {cartao}
    </Link>
  )
}
