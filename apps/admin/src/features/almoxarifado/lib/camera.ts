import type { BarcodeDetector as DetectorDoPonyfill } from 'barcode-detector/ponyfill'

/** Formatos das etiquetas: QR e Code 128. */
const FORMATOS = ['qr_code', 'code_128'] as const

export interface DetectorDeCodigos {
  /** Textos dos códigos que aparecem no quadro de vídeo atual. */
  detectar: (video: HTMLVideoElement) => Promise<string[]>
}

type ConstrutorDeDetector = new (opcoes: {
  formats: (typeof FORMATOS)[number][]
}) => Pick<DetectorDoPonyfill, 'detect'>

function construtorNativo(): ConstrutorDeDetector | null {
  const candidato: unknown = Reflect.get(window, 'BarcodeDetector')
  return typeof candidato === 'function' ? (candidato as ConstrutorDeDetector) : null
}

/**
 * Detector de códigos: o nativo do navegador quando existe; senão o ponyfill (zxing em WebAssembly),
 * carregado só aqui. O `.wasm` é servido pelo próprio app (import com `?url`), nunca por CDN.
 */
export async function criarDetector(): Promise<DetectorDeCodigos> {
  let Construtor = construtorNativo()
  if (Construtor === null) {
    const [{ BarcodeDetector, prepareZXingModule }, { default: urlDoWasm }] = await Promise.all([
      import('barcode-detector/ponyfill'),
      import('zxing-wasm/reader/zxing_reader.wasm?url'),
    ])
    prepareZXingModule({
      overrides: {
        locateFile: (caminho: string, prefixo: string) =>
          caminho.endsWith('.wasm') ? urlDoWasm : `${prefixo}${caminho}`,
      },
    })
    Construtor = BarcodeDetector
  }
  const detector = new Construtor({ formats: [...FORMATOS] })
  return {
    detectar: async (video) => {
      const achados = await detector.detect(video)
      return achados.map((a) => a.rawValue)
    },
  }
}

/** Abre a câmera, de preferência a traseira. */
export function abrirCamera(): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: 'environment' } },
    audio: false,
  })
}

export function pararCamera(stream: MediaStream | null): void {
  stream?.getTracks().forEach((faixa) => faixa.stop())
}

/**
 * Abre o detector e a câmera ao mesmo tempo. Se um dos dois falha, a câmera que chegou a abrir é
 * parada antes de devolver o erro: nunca fica um stream vivo sem dono.
 */
export async function abrirDetectorECamera<D>(
  criar: () => Promise<D>,
  abrir: () => Promise<MediaStream>,
): Promise<{ detector: D; camera: MediaStream }> {
  const [detector, camera] = await Promise.allSettled([criar(), abrir()])
  if (detector.status === 'fulfilled' && camera.status === 'fulfilled') {
    return { detector: detector.value, camera: camera.value }
  }
  if (camera.status === 'fulfilled') pararCamera(camera.value)
  if (detector.status === 'rejected') throw detector.reason
  if (camera.status === 'rejected') throw camera.reason
  throw new Error('Não foi possível abrir a câmera.')
}

/** `getUserMedia` existe? Em página sem HTTPS fora do localhost, `mediaDevices` nem aparece. */
export function cameraDisponivel(): boolean {
  return window.isSecureContext && typeof navigator.mediaDevices?.getUserMedia === 'function'
}
