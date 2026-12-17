import { create } from 'zustand'
import type { RespostaSessao, UsuarioSessao } from '@becas/shared'

export type StatusSessao = 'carregando' | 'autenticado' | 'anonimo'

interface SessaoState {
  status: StatusSessao
  usuario: UsuarioSessao | null
  /** Só em memória: nada de token em localStorage. */
  accessToken: string | null
  entrar: (sessao: RespostaSessao) => void
  encerrar: () => void
}

export const useSessaoStore = create<SessaoState>()((set) => ({
  status: 'carregando',
  usuario: null,
  accessToken: null,
  entrar: ({ accessToken, usuario }) => set({ status: 'autenticado', usuario, accessToken }),
  encerrar: () => set({ status: 'anonimo', usuario: null, accessToken: null }),
}))
