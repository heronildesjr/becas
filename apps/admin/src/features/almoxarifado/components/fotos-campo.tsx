import { Camera, ImagePlus, LoaderCircle, RotateCw, X } from 'lucide-react'
import { useId, useRef } from 'react'
import { Button } from '@becas/ui'
import { contagemDeFotos, vagasParaFotos } from '../lib/fotos-novas'
import type { useFotosNovas } from '../lib/use-fotos-novas'

type Fotos = ReturnType<typeof useFotosNovas>

interface Props {
  fotos: Fotos
  desabilitado?: boolean
}

const TEXTO_DO_ESTADO = {
  reduzindo: 'Preparando…',
  enviando: 'Enviando…',
  pronta: 'Pronta',
  erro: 'Falhou',
} as const

/**
 * Fotos do movimento: até 3, opcionais. No celular o botão abre a câmera; no computador, o seletor
 * de arquivos. Cada foto é reduzida e enviada na hora; o formulário guarda só os ids.
 */
export function FotosCampo({ fotos, desabilitado = false }: Props) {
  const entrada = useRef<HTMLInputElement>(null)
  const raiz = useRef<HTMLFieldSetElement>(null)
  const botaoAdicionar = useRef<HTMLButtonElement>(null)
  const idDescricao = useId()
  const vagas = vagasParaFotos(fotos.fotos)

  /** Tira a foto e leva o foco ao "Remover" da vizinha; sem vizinha, ao "Adicionar foto". */
  const removerComFoco = (chave: string, indice: number) => {
    const vizinha = fotos.fotos[indice + 1] ?? fotos.fotos[indice - 1]
    fotos.remover(chave)
    requestAnimationFrame(() => {
      const alvo = vizinha
        ? raiz.current?.querySelector<HTMLElement>(
            `[data-foto="${vizinha.chave}"] button[data-acao="remover"]`,
          )
        : botaoAdicionar.current
      alvo?.focus()
    })
  }

  return (
    <fieldset ref={raiz} className="space-y-2">
      <legend className="text-sm font-medium">Fotos</legend>
      <p id={idDescricao} className="text-xs text-pretty text-muted-foreground">
        Opcional, mas ajuda a conferir a peça depois: uma foto do defeito vale mais que uma frase.
        Até 3 fotos; cada uma é reduzida antes de enviar.
      </p>
      <input
        ref={entrada}
        type="file"
        accept="image/*"
        capture="environment"
        multiple
        hidden
        aria-describedby={idDescricao}
        onChange={(e) => {
          fotos.adicionar(Array.from(e.target.files ?? []))
          e.target.value = ''
        }}
      />
      {fotos.fotos.length > 0 && (
        <ul className="grid gap-2">
          {fotos.fotos.map((foto, i) => {
            const erro = fotos.errosDoServidor[foto.chave] ?? foto.erro
            return (
              <li
                key={foto.chave}
                data-foto={foto.chave}
                className="flex items-center gap-3 rounded-md border bg-card p-2"
              >
                <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted">
                  {foto.previewUrl ? (
                    <img
                      src={foto.previewUrl}
                      alt={`Prévia da foto ${i + 1}: ${foto.nome}`}
                      className="size-full object-cover"
                    />
                  ) : (
                    <Camera className="size-5 text-muted-foreground" aria-hidden />
                  )}
                </span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block truncate font-medium">Foto {i + 1}</span>
                  <span
                    className={
                      erro
                        ? 'block text-xs text-destructive'
                        : 'block text-xs text-muted-foreground'
                    }
                    role={erro ? 'alert' : undefined}
                  >
                    {erro ?? TEXTO_DO_ESTADO[foto.estado]}
                  </span>
                </span>
                {(foto.estado === 'reduzindo' || foto.estado === 'enviando') && (
                  <LoaderCircle className="size-4 animate-spin text-muted-foreground" aria-hidden />
                )}
                {foto.estado === 'erro' && foto.blob && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fotos.tentarDeNovo(foto.chave)}
                    disabled={desabilitado}
                  >
                    <RotateCw aria-hidden />
                    Tentar de novo
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remover a foto ${i + 1}`}
                  data-acao="remover"
                  onClick={() => removerComFoco(foto.chave, i)}
                  disabled={desabilitado}
                >
                  <X aria-hidden />
                </Button>
              </li>
            )
          })}
        </ul>
      )}
      <div className="flex items-center justify-between gap-3">
        <Button
          ref={botaoAdicionar}
          type="button"
          variant="outline"
          size="sm"
          disabled={desabilitado || vagas === 0}
          onClick={() => entrada.current?.click()}
        >
          <ImagePlus aria-hidden />
          Adicionar foto
        </Button>
        <p role="status" className="text-xs text-muted-foreground">
          {contagemDeFotos(fotos.fotos)}
        </p>
      </div>
    </fieldset>
  )
}
