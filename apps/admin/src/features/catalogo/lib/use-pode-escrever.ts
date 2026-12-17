import { podeEscreverCatalogo, type RecursoCatalogo } from '@becas/shared'
import { useAuth } from '@/features/auth'

/** O papel logado escreve neste recurso do catálogo? Esconde botões e ações; a API também nega. */
export function usePodeEscrever(recurso: RecursoCatalogo): boolean {
  const { usuario } = useAuth()
  return usuario ? podeEscreverCatalogo(usuario.papel, recurso) : false
}
