import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import {
  kitSchema,
  paginadoSchema,
  type AtualizarKitInput,
  type CriarKitInput,
} from '@becas/shared'
import { http } from '@/lib/http'
import { useInvalidarCatalogo, type ParamsLista } from './consulta'

const listaSchema = paginadoSchema(kitSchema)

export function useKits(params: ParamsLista) {
  return useQuery({
    queryKey: ['catalogo', 'kits', params],
    queryFn: () => http.get('/catalogo/kits', listaSchema, params),
    placeholderData: keepPreviousData,
  })
}

export function useKit(id: string | undefined) {
  return useQuery({
    queryKey: ['catalogo', 'kits', 'detalhe', id],
    queryFn: () => http.get(`/catalogo/kits/${id ?? ''}`, kitSchema),
    enabled: id !== undefined,
  })
}

export function useCriarKit() {
  const invalidar = useInvalidarCatalogo()
  return useMutation({
    mutationFn: (dados: CriarKitInput) => http.post('/catalogo/kits', kitSchema, dados),
    onSuccess: invalidar,
  })
}

export function useAtualizarKit() {
  const invalidar = useInvalidarCatalogo()
  return useMutation({
    mutationFn: ({ id, dados }: { id: string; dados: AtualizarKitInput }) =>
      http.patch(`/catalogo/kits/${id}`, kitSchema, dados),
    onSuccess: invalidar,
  })
}
