import { podeNoEstoque, type PermissaoEstoque } from '@becas/shared'
import { useAuth } from '@/features/auth'

/** O papel logado tem esta permissão no estoque? Esconde botões e telas; a API também nega. */
export function usePodeNoEstoque(permissao: PermissaoEstoque): boolean {
  const { usuario } = useAuth()
  return usuario ? podeNoEstoque(usuario.papel, permissao) : false
}
