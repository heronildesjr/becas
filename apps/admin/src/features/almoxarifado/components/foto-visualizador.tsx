import { ChevronLeft, ChevronRight, ImageOff } from 'lucide-react'
import { useState, type KeyboardEvent } from 'react'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@becas/ui'

export interface FotoParaVer {
  id: string
  url: string
  alt: string
  legenda: string
}

interface Props {
  fotos: readonly FotoParaVer[]
  /** Índice da foto aberta; `null` com o visualizador fechado. */
  indice: number | null
  onIndice: (indice: number | null) => void
  onRecarregar: () => void
}

/** Foto ampliada com legenda, anterior e próxima (botões e setas do teclado). */
export function FotoVisualizador({ fotos, indice, onIndice, onRecarregar }: Props) {
  const [falhouId, setFalhouId] = useState<string | null>(null)
  const foto = indice === null ? undefined : fotos[indice]

  function ir(delta: number) {
    if (indice === null) return
    const proximo = indice + delta
    if (proximo >= 0 && proximo < fotos.length) onIndice(proximo)
  }

  function aoTeclar(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'ArrowLeft') ir(-1)
    else if (e.key === 'ArrowRight') ir(1)
  }

  return (
    <Dialog open={foto !== undefined} onOpenChange={(aberto) => !aberto && onIndice(null)}>
      <DialogContent className="sm:max-w-3xl" onKeyDown={aoTeclar}>
        <DialogHeader>
          <DialogTitle>
            Foto {(indice ?? 0) + 1} de {fotos.length}
          </DialogTitle>
          <DialogDescription>{foto?.legenda}</DialogDescription>
        </DialogHeader>
        {foto &&
          (falhouId === foto.id ? (
            <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-md bg-muted text-sm text-muted-foreground">
              <ImageOff className="size-6" aria-hidden />
              <p>Não foi possível carregar a foto. O link pode ter vencido.</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setFalhouId(null)
                  onRecarregar()
                }}
              >
                Recarregar
              </Button>
            </div>
          ) : (
            <img
              src={foto.url}
              alt={foto.alt}
              onError={() => setFalhouId(foto.id)}
              className="max-h-[60vh] w-full rounded-md bg-muted object-contain"
            />
          ))}
        <div className="flex justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => ir(-1)}
            disabled={indice === null || indice === 0}
          >
            <ChevronLeft aria-hidden />
            Anterior
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => ir(1)}
            disabled={indice === null || indice >= fotos.length - 1}
          >
            Próxima
            <ChevronRight aria-hidden />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
