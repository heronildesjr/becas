import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import {
  paginadoSchema,
  tipoPecaSchema,
  type AtualizarTipoPecaInput,
  type CriarTipoPecaInput,
} from '@becas/shared'
import { http } from '@/lib/http'
import { useInvalidarCatalogo, type ParamsLista } from './consulta'

const listaSchema = paginadoSchema(tipoPecaSchema)

export function useTiposPeca(params: ParamsLista) {
  return useQuery({
    queryKey: ['catalogo', 'tipos', params],
    queryFn: () => http.get('/catalogo/tipos', listaSchema, params),
    placeholderData: keepPreviousData,
  })
}

export function useCriarTipoPeca() {
  const invalidar = useInvalidarCatalogo()
  return useMutation({
    mutationFn: (dados: CriarTipoPecaInput) => http.post('/catalogo/tipos', tipoPecaSchema, dados),
    onSuccess: invalidar,
  })
}

export function useAtualizarTipoPeca() {
  const invalidar = useInvalidarCatalogo()
  return useMutation({
    mutationFn: ({ id, dados }: { id: string; dados: AtualizarTipoPecaInput }) =>
      http.patch(`/catalogo/tipos/${id}`, tipoPecaSchema, dados),
    onSuccess: invalidar,
  })
}
