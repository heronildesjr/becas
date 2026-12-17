import { useNavigate } from 'react-router'
import { sair } from './api/auth.api'

/** Encerra a sessão e leva para o login, sem guardar a página de onde saiu. */
export function useSair(): () => void {
  const navegar = useNavigate()
  return () => {
    void sair()
      .catch(() => undefined)
      .finally(() => void navegar('/login', { replace: true }))
  }
}
