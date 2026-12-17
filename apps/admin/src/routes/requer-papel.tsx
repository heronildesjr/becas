import { Outlet } from 'react-router'
import type { PapelEquipe } from '@becas/shared'
import { useAuth } from '@/features/auth'
import { SemAcessoPage } from '@/pages/sem-acesso-page'

export function RequerPapel({ papeis }: { papeis: readonly PapelEquipe[] }) {
  const { usuario } = useAuth()
  if (!usuario) return null
  return papeis.includes(usuario.papel) ? <Outlet /> : <SemAcessoPage />
}
