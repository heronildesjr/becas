import { QueryClient } from '@tanstack/react-query'
import { ErroApi } from './http-error'

const SEM_NOVA_TENTATIVA = new Set([401, 403, 404])

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (tentativas, erro) =>
        tentativas < 1 && !(erro instanceof ErroApi && SEM_NOVA_TENTATIVA.has(erro.status)),
      refetchOnWindowFocus: false,
      staleTime: 30_000,
    },
  },
})
