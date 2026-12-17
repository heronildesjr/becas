import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  paginadoSchema,
  usuarioSchema,
  type AtualizarUsuarioInput,
  type CriarUsuarioInput,
  type RedefinirSenhaInput,
} from '@becas/shared'
import { http } from '@/lib/http'

const listaSchema = paginadoSchema(usuarioSchema)

type ParamsLista = Record<string, string | number | boolean | undefined>

export function useUsuarios(params: ParamsLista) {
  return useQuery({
    queryKey: ['usuarios', params],
    queryFn: () => http.get('/usuarios', listaSchema, params),
    placeholderData: keepPreviousData,
  })
}

function useInvalidarUsuarios() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: ['usuarios'] })
}

export function useCriarUsuario() {
  const invalidar = useInvalidarUsuarios()
  return useMutation({
    mutationFn: (dados: CriarUsuarioInput) => http.post('/usuarios', usuarioSchema, dados),
    onSuccess: invalidar,
  })
}

export function useAtualizarUsuario() {
  const invalidar = useInvalidarUsuarios()
  return useMutation({
    mutationFn: ({ id, dados }: { id: string; dados: AtualizarUsuarioInput }) =>
      http.patch(`/usuarios/${id}`, usuarioSchema, dados),
    onSuccess: invalidar,
  })
}

export function useRedefinirSenha() {
  return useMutation({
    mutationFn: ({ id, dados }: { id: string; dados: RedefinirSenhaInput }) =>
      http.postVazio(`/usuarios/${id}/senha`, dados),
  })
}
