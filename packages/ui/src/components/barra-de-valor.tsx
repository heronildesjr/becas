import { cn } from '../lib/utils'

/** Largura da barra em %, entre 0 e 100. Máximo zero, negativo ou inválido dá 0. */
export function larguraDaBarra(valor: number, maximo: number): number {
  if (!Number.isFinite(valor) || !Number.isFinite(maximo) || maximo <= 0 || valor <= 0) return 0
  return Math.min(100, (valor / maximo) * 100)
}

function formatoPadrao(valor: number): string {
  return valor.toLocaleString('pt-BR')
}

export interface BarraDeValorProps {
  rotulo: string
  valor: number
  /** O valor que enche a barra (em geral o maior da série). */
  maximo: number
  /** Como escrever o número ao lado ("R$ 1.250,00", "12%"). Padrão: inteiro em pt-BR. */
  formato?: (valor: number) => string
  /** Degrau mais escuro do cinza, para o item que a leitura deve achar primeiro. */
  destaque?: boolean
  className?: string
}

/**
 * Barra horizontal monocromática com rótulo e número escritos ao lado (sem depender da cor).
 * Para leitor de tela é uma imagem só, com rótulo e valor no `aria-label`; a tabela com os mesmos
 * números fica logo abaixo, na tela que usa.
 */
export function BarraDeValor({
  rotulo,
  valor,
  maximo,
  formato = formatoPadrao,
  destaque = false,
  className,
}: BarraDeValorProps) {
  const texto = formato(valor)
  const largura = larguraDaBarra(valor, maximo)
  return (
    <div
      role="img"
      aria-label={`${rotulo}: ${texto}`}
      className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 text-sm', className)}
    >
      {/* o rótulo quebra em vez de truncar: no celular vai acima da barra, e o title não ajuda no
          toque (F3-UI-04) */}
      <span className="w-full shrink-0 break-words text-muted-foreground sm:w-40">{rotulo}</span>
      <span className="h-2 min-w-0 flex-1 overflow-hidden rounded-md bg-muted">
        <span
          data-destaque={destaque || undefined}
          className={cn('block h-full rounded-md', destaque ? 'bg-chart-1' : 'bg-chart-3')}
          style={{ width: `${largura}%` }}
        />
      </span>
      <span className="shrink-0 text-right font-medium tabular-nums">{texto}</span>
    </div>
  )
}
