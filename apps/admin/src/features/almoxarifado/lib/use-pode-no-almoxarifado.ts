import { podeNoAlmoxarifado, type PermissaoAlmoxarifado } from '@becas/shared'
import { useAuth } from '@/features/auth'

/** O papel logado tem esta permissão no almoxarifado? Esconde botões e telas; a API também nega. */
export function usePodeNoAlmoxarifado(permissao: PermissaoAlmoxarifado): boolean {
  const { usuario } = useAuth()
  return usuario ? podeNoAlmoxarifado(usuario.papel, permissao) : false
}
