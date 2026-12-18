import { useMutation } from '@tanstack/react-query'
import { fotoEnviadaSchema } from '@becas/shared'
import { http } from '@/lib/http'
import { TIPO_FOTO_ENVIADA } from '../lib/reduzir-imagem'

/** Envia uma foto já reduzida (corpo bruto, sem multipart) e devolve o id para `fotoIds`. */
export function useEnviarFoto() {
  return useMutation({
    mutationFn: (foto: Blob) =>
      http.postBinario('/arquivos/fotos', fotoEnviadaSchema, foto, TIPO_FOTO_ENVIADA),
  })
}
