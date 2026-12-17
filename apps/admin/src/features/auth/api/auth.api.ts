import { useMutation } from '@tanstack/react-query'
import { respostaSessaoSchema, type AlterarSenhaInput, type LoginInput } from '@becas/shared'
import { encerrarSessaoLocal, http, renovarSessao } from '@/lib/http'
import { useSessaoStore } from '../sessao-store'

export async function entrar(dados: LoginInput): Promise<void> {
  const sessao = await http.post('/auth/login', respostaSessaoSchema, dados)
  useSessaoStore.getState().entrar(sessao)
}

export async function sair(): Promise<void> {
  try {
    await http.postVazio('/auth/logout')
  } finally {
    encerrarSessaoLocal()
  }
}

let inicializacao: Promise<void> | null = null

/** Pergunta ao servidor, pelo cookie, se já há sessão. Roda uma vez por carga da página. */
export function iniciarSessao(): Promise<void> {
  inicializacao ??= renovarSessao().then(
    (resultado) => {
      if (resultado === 'sem-sessao') useSessaoStore.getState().encerrar()
    },
    () => useSessaoStore.getState().encerrar(),
  )
  return inicializacao
}

export function useAlterarSenha() {
  return useMutation({
    mutationFn: async (dados: AlterarSenhaInput) => {
      const sessao = await http.post('/auth/senha', respostaSessaoSchema, dados)
      useSessaoStore.getState().entrar(sessao)
    },
  })
}
