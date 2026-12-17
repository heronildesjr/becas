import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import {
  modeloSchema,
  paginadoSchema,
  type AtualizarModeloInput,
  type CriarModeloInput,
} from '@becas/shared'
import { http } from '@/lib/http'
import { useInvalidarCatalogo, type ParamsLista } from './consulta'

const listaSchema = paginadoSchema(modeloSchema)

export function useModelos(params: ParamsLista) {
  return useQuery({
    queryKey: ['catalogo', 'modelos', params],
    queryFn: () => http.get('/catalogo/modelos', listaSchema, params),
    placeholderData: keepPreviousData,
  })
}

export function useCriarModelo() {
  const invalidar = useInvalidarCatalogo()
  return useMutation({
    mutationFn: (dados: CriarModeloInput) => http.post('/catalogo/modelos', modeloSchema, dados),
    onSuccess: invalidar,
  })
}

export function useAtualizarModelo() {
  const invalidar = useInvalidarCatalogo()
  return useMutation({
    mutationFn: ({ id, dados }: { id: string; dados: AtualizarModeloInput }) =>
      http.patch(`/catalogo/modelos/${id}`, modeloSchema, dados),
    onSuccess: invalidar,
  })
}
