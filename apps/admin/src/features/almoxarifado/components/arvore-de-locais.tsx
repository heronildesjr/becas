import { ChevronDown, ChevronRight } from 'lucide-react'
import { useRef, useState, type KeyboardEvent } from 'react'
import { ROTULO_TIPO_LOCAL } from '@becas/shared'
import { Badge, cn } from '@becas/ui'
import { acaoDaTecla, descreverRamo, seloInativo, type LinhaArvore } from '../lib/arvore-locais'

interface Props {
  linhas: readonly LinhaArvore[]
  selecionadoId: string | null
  onSelecionar: (id: string) => void
  /** Toque ou clique numa linha (não as setas do teclado): a tela pode levar o olhar ao painel. */
  aoTocar?: (id: string) => void
  onAlternar: (id: string, abrir: boolean) => void
  /** Nome acessível da árvore. */
  rotulo?: string
}

/**
 * Árvore de locais (WAI-ARIA tree), achatada: cada linha leva `aria-level`, `aria-setsize` e
 * `aria-posinset`. Uma parada de tabulação só (foco itinerante); as setas andam, abrem e fecham,
 * e o item em foco é o selecionado. As ações do local ficam no painel ao lado, fora da árvore.
 */
export function ArvoreDeLocais({
  linhas,
  selecionadoId,
  onSelecionar,
  aoTocar,
  onAlternar,
  rotulo = 'Locais',
}: Props) {
  const raiz = useRef<HTMLUListElement>(null)
  const [focoLivre, setFocoLivre] = useState<string | null>(null)
  const primeira = linhas[0]?.no.local.id ?? null
  const visivel = (id: string | null) => id !== null && linhas.some((l) => l.no.local.id === id)
  // O foco itinerante é o selecionado; sem ele (ou fora da lista filtrada), o último focado ou a primeira linha.
  const paradaDeTab = visivel(selecionadoId)
    ? selecionadoId
    : visivel(focoLivre)
      ? focoLivre
      : primeira

  function focar(id: string) {
    const alvo = Array.from(raiz.current?.querySelectorAll<HTMLElement>('[data-no-id]') ?? []).find(
      (el) => el.dataset.noId === id,
    )
    alvo?.focus()
  }

  function aoTeclar(evento: KeyboardEvent<HTMLLIElement>, id: string) {
    if (evento.target !== evento.currentTarget) return
    const resultado = acaoDaTecla(evento.key, linhas, id)
    if (resultado === null) return
    evento.preventDefault()
    if (resultado.alternar !== null) onAlternar(id, resultado.alternar === 'abrir')
    if (resultado.focoId !== id) {
      setFocoLivre(resultado.focoId)
      onSelecionar(resultado.focoId)
      focar(resultado.focoId)
    }
  }

  return (
    <ul ref={raiz} role="tree" aria-label={rotulo} className="space-y-0.5">
      {linhas.map((linha) => {
        const { local } = linha.no
        const selo = seloInativo(local)
        const selecionado = local.id === selecionadoId
        return (
          <li
            key={local.id}
            role="treeitem"
            data-no-id={local.id}
            aria-level={linha.nivel}
            aria-setsize={linha.irmaos}
            aria-posinset={linha.posicao}
            aria-expanded={linha.temFilhos ? linha.aberto : undefined}
            aria-selected={selecionado}
            tabIndex={local.id === paradaDeTab ? 0 : -1}
            onClick={() => {
              onSelecionar(local.id)
              aoTocar?.(local.id)
            }}
            onFocus={(e) => {
              if (e.target === e.currentTarget) setFocoLivre(local.id)
            }}
            onKeyDown={(e) => aoTeclar(e, local.id)}
            style={{ paddingLeft: `${(linha.nivel - 1) * 1.25 + 0.5}rem` }}
            className={cn(
              'flex min-h-10 cursor-pointer items-center gap-2 rounded-md py-1.5 pr-2 text-sm outline-none',
              'hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50',
              selecionado && 'bg-accent text-accent-foreground',
              selo !== null && 'text-muted-foreground',
            )}
          >
            <span
              aria-hidden
              className="flex size-6 shrink-0 items-center justify-center rounded-md hover:bg-background"
              onClick={(e) => {
                if (!linha.temFilhos) return
                e.stopPropagation()
                onAlternar(local.id, !linha.aberto)
              }}
            >
              {linha.temFilhos &&
                (linha.aberto ? (
                  <ChevronDown className="size-4" />
                ) : (
                  <ChevronRight className="size-4" />
                ))}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{local.nome}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {ROTULO_TIPO_LOCAL[local.tipo]} ·{' '}
                {descreverRamo(linha.no.unidadesRamo, linha.no.pecasRamo)}
              </span>
            </span>
            {selo !== null && <Badge variant="neutral">{selo}</Badge>}
          </li>
        )
      })}
    </ul>
  )
}
