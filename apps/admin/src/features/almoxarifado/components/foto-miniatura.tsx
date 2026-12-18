import { ImageOff } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@becas/ui'

interface Props {
  url: string
  alt: string
  /** Rótulo do botão que amplia ("Ampliar foto 1 de 2"). */
  rotuloAmpliar: string
  onAmpliar: () => void
  /** Refaz a consulta do livro, que devolve URLs assinadas novas. */
  onRecarregar: () => void
}

/** Miniatura que abre o visualizador. A URL assinada vale 15 minutos: se vencer, oferece "Recarregar". */
export function FotoMiniatura({ url, alt, rotuloAmpliar, onAmpliar, onRecarregar }: Props) {
  const [falhou, setFalhou] = useState(false)
  if (falhou) {
    return (
      <div className="flex size-20 flex-col items-center justify-center gap-1 rounded-md border bg-muted text-center">
        <ImageOff className="size-4 text-muted-foreground" aria-hidden />
        <Button
          type="button"
          variant="link"
          size="xs"
          className="h-auto p-0 text-xs"
          onClick={() => {
            setFalhou(false)
            onRecarregar()
          }}
        >
          Recarregar
        </Button>
      </div>
    )
  }
  return (
    <button
      type="button"
      onClick={onAmpliar}
      aria-label={rotuloAmpliar}
      className="size-20 shrink-0 overflow-hidden rounded-md border bg-muted outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <img
        src={url}
        alt={alt}
        loading="lazy"
        onError={() => setFalhou(true)}
        className="size-full object-cover"
      />
    </button>
  )
}
