import { describe, expect, it, vi } from 'vitest'
import { abrirDetectorECamera } from './camera'

function streamFalso() {
  const parar = vi.fn()
  const stream = { getTracks: () => [{ stop: parar }, { stop: parar }] } as unknown as MediaStream
  return { stream, parar }
}

describe('abrirDetectorECamera', () => {
  it('devolve o detector e a câmera quando os dois abrem', async () => {
    const { stream, parar } = streamFalso()
    const r = await abrirDetectorECamera(
      () => Promise.resolve('detector'),
      () => Promise.resolve(stream),
    )
    expect(r).toEqual({ detector: 'detector', camera: stream })
    expect(parar).not.toHaveBeenCalled()
  })

  it('detector que falha para a câmera que abriu, mesmo chegando depois', async () => {
    const { stream, parar } = streamFalso()
    await expect(
      abrirDetectorECamera(
        () => Promise.reject(new Error('sem wasm')),
        () => new Promise<MediaStream>((ok) => setTimeout(() => ok(stream), 5)),
      ),
    ).rejects.toThrow('sem wasm')
    expect(parar).toHaveBeenCalledTimes(2)
  })

  it('câmera negada: o erro da câmera sobe e não há o que parar', async () => {
    const negada = new DOMException('negado', 'NotAllowedError')
    await expect(
      abrirDetectorECamera(
        () => Promise.resolve('detector'),
        () => Promise.reject(negada),
      ),
    ).rejects.toBe(negada)
  })
})
