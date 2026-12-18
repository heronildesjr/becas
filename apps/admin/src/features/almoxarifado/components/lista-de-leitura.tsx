import { ArrowRight, TriangleAlert, X } from 'lucide-react'
import type { Ref } from 'react'
import { Button, cn } from '@becas/ui'
import { CondicaoBadge } from './condicao-badge'
import { StatusBadge } from './status-badge'
import type { LinhaAvaliada } from '../lib/leituras'

interface Props {
  /** Na ordem em que foram lidas; a tela mostra a mais nova primeiro. */
  linhas: readonly LinhaAvaliada[]
  errosDoServidor: Readonly<Record<string, string>>
  destacadaId: string | null
  aoRemover: (id: string) => void
  listaRef: Ref<HTMLUListElement>
  /** Há operação escolhida: sem previsão, os campos dela ainda estão por preencher. */
  esperaCampos?: boolean
}

/**
 * Peças lidas, a mais nova no topo. Linha com problema leva o motivo escrito e o ícone de aviso;
 * a cor nunca é o único sinal. O botão de remover de cada linha leva `data-remover` para o foco.
 */
export function ListaDeLeitura({
  linhas,
  errosDoServidor,
  destacadaId,
  aoRemover,
  listaRef,
  esperaCampos = false,
}: Props) {
  const exibidas = [...linhas].reverse()
  return (
    <ul
      ref={listaRef}
      aria-label="Peças lidas"
      className="divide-y overflow-hidden rounded-lg border bg-card shadow-card"
    >
      {exibidas.map((linha) => {
        const { unidade } = linha
        const problema = errosDoServidor[unidade.id] ?? linha.problema
        return (
          <li
            key={unidade.id}
            data-linha={unidade.id}
            tabIndex={-1}
            className={cn(
              'flex scroll-mb-24 flex-wrap items-start gap-x-4 gap-y-2 px-3 py-2.5 transition-colors',
              destacadaId === unidade.id && 'bg-muted',
            )}
          >
            <div className="min-w-0 flex-1 basis-56 space-y-0.5">
              <p className="font-mono text-sm font-semibold">{unidade.codigo}</p>
              <p className="text-sm">{unidade.variante.rotulo}</p>
              <p className="text-xs text-muted-foreground">
                {unidade.local?.caminho ?? 'Fora do almoxarifado'}
              </p>
            </div>
            <div className="min-w-0 flex-1 basis-56 space-y-1.5">
              <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                Agora:
                <StatusBadge status={unidade.status} />
                <CondicaoBadge condicao={unidade.condicao} />
              </p>
              {problema !== null ? (
                <p className="flex items-start gap-1.5 text-sm text-destructive">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>
                    <span className="font-medium">Problema: </span>
                    {problema}
                  </span>
                </p>
              ) : linha.previsto !== null ? (
                <p className="flex items-center gap-1.5 text-sm">
                  <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span>
                    <span className="text-muted-foreground">Depois: </span>
                    {linha.previsto}
                  </span>
                </p>
              ) : (
                esperaCampos && (
                  <p className="text-sm text-muted-foreground">
                    Depois: preencha os campos da operação
                  </p>
                )
              )}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              data-remover={unidade.id}
              aria-label={`Remover ${unidade.codigo} da lista`}
              onClick={() => aoRemover(unidade.id)}
            >
              <X aria-hidden />
            </Button>
          </li>
        )
      })}
    </ul>
  )
}
