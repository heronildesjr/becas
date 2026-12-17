import { useSessaoStore } from './sessao-store'

export function useAuth() {
  const status = useSessaoStore((s) => s.status)
  const usuario = useSessaoStore((s) => s.usuario)
  return { status, usuario }
}
