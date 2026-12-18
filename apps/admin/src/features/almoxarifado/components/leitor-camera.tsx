import { Camera, CameraOff, LoaderCircle, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@becas/ui'
import { abrirCamera, abrirDetectorECamera, criarDetector, pararCamera } from '../lib/camera'
import { mensagemDeErroDaCamera } from '../lib/camera-erros'
import { ehRepeticaoDaCamera, type UltimaLeituraDaCamera } from '../lib/leitor'

interface Props {
  /** Texto cru da etiqueta (pode ser uma URL): quem recebe normaliza. */
  aoLer: (texto: string) => void
  aoFechar: () => void
  /** Última frase de leitura ("AC-0410 adicionada..."): aparece sobre o vídeo, onde a pessoa olha. */
  ultimaLeitura?: string
}

const INTERVALO_DA_LEITURA_MS = 250

type Estado = { tipo: 'abrindo' } | { tipo: 'lendo' } | { tipo: 'erro'; mensagem: string }

/**
 * Painel da câmera: vídeo com moldura de mira e leitura contínua de QR e Code 128. Fechar o painel
 * (ou desmontar) desliga a câmera. O detector é carregado só ao abrir.
 */
export function LeitorCamera({ aoLer, aoFechar, ultimaLeitura = '' }: Props) {
  const video = useRef<HTMLVideoElement>(null)
  const aoLerAtual = useRef(aoLer)
  const [estado, setEstado] = useState<Estado>({ tipo: 'abrindo' })

  useEffect(() => {
    aoLerAtual.current = aoLer
  }, [aoLer])

  useEffect(() => {
    let cancelado = false
    let stream: MediaStream | null = null
    let temporizador: ReturnType<typeof setTimeout> | undefined
    let ultima: UltimaLeituraDaCamera | null = null

    async function iniciar() {
      try {
        if (!window.isSecureContext || typeof navigator.mediaDevices?.getUserMedia !== 'function') {
          throw new DOMException('Sem contexto seguro', 'SecurityError')
        }
        const { detector, camera } = await abrirDetectorECamera(criarDetector, abrirCamera)
        if (cancelado) {
          pararCamera(camera)
          return
        }
        // guardado já: se o play() falhar, o catch e a limpeza param a câmera
        stream = camera
        const elemento = video.current
        if (!elemento) {
          pararCamera(camera)
          return
        }
        elemento.srcObject = camera
        await elemento.play()
        setEstado({ tipo: 'lendo' })

        const varrer = async () => {
          if (cancelado) return
          try {
            if (elemento.readyState >= 2) {
              const textos = await detector.detectar(elemento)
              for (const texto of textos) {
                const agora = performance.now()
                if (ehRepeticaoDaCamera(ultima, texto, agora)) continue
                ultima = { codigo: texto, em: agora }
                aoLerAtual.current(texto)
              }
            }
          } catch {
            // Um quadro que não pôde ser lido não derruba a leitura: tenta o próximo.
          }
          if (!cancelado) temporizador = setTimeout(() => void varrer(), INTERVALO_DA_LEITURA_MS)
        }
        void varrer()
      } catch (e) {
        pararCamera(stream)
        stream = null
        if (cancelado) return
        const nome = e instanceof DOMException ? e.name : ''
        setEstado({ tipo: 'erro', mensagem: mensagemDeErroDaCamera(nome, window.isSecureContext) })
      }
    }

    void iniciar()
    return () => {
      cancelado = true
      if (temporizador !== undefined) clearTimeout(temporizador)
      pararCamera(stream)
    }
  }, [])

  return (
    <section
      aria-label="Leitura pela câmera"
      className="space-y-3 rounded-lg border bg-card p-3 shadow-card"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-medium">
          <Camera className="size-4" aria-hidden />
          Câmera
        </p>
        <Button type="button" variant="outline" size="sm" onClick={aoFechar}>
          <X aria-hidden />
          Desligar a câmera
        </Button>
      </div>
      {estado.tipo === 'erro' ? (
        <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
          <CameraOff className="mt-0.5 size-4 shrink-0" aria-hidden />
          {estado.mensagem}
        </p>
      ) : (
        <div className="relative mx-auto aspect-4/3 w-full max-w-md sm:aspect-video overflow-hidden rounded-md bg-muted">
          <video
            ref={video}
            muted
            playsInline
            aria-label="Imagem da câmera"
            className="size-full object-cover"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-[18%] rounded-md border-2 border-primary-foreground"
          />
          {estado.tipo === 'lendo' && ultimaLeitura !== '' && (
            <p
              aria-hidden
              className="absolute inset-x-0 bottom-0 bg-background/85 px-2 py-1.5 text-center text-sm font-medium text-pretty"
            >
              {ultimaLeitura}
            </p>
          )}
          {estado.tipo === 'abrindo' && (
            <p
              role="status"
              className="absolute inset-0 flex items-center justify-center gap-2 bg-muted text-sm text-muted-foreground"
            >
              <LoaderCircle className="size-4 animate-spin" aria-hidden />
              Abrindo a câmera…
            </p>
          )}
        </div>
      )}
    </section>
  )
}
