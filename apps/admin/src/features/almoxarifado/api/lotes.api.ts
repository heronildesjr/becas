import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { loteResumoSchema, loteSchema, paginadoSchema, type CriarLoteInput } from '@becas/shared'
import { http } from '@/lib/http'
import { useInvalidarAlmoxarifado, type ParamsLista } from './consulta'

const listaSchema = paginadoSchema(loteResumoSchema)

export function useLotes(params: ParamsLista) {
  return useQuery({
    queryKey: ['almoxarifado', 'lotes', params],
    queryFn: () => http.get('/almoxarifado/lotes', listaSchema, params),
    placeholderData: keepPreviousData,
  })
}

export function useLote(id: string | undefined) {
  return useQuery({
    queryKey: ['almoxarifado', 'lotes', 'detalhe', id],
    queryFn: () => http.get(`/almoxarifado/lotes/${id ?? ''}`, loteSchema),
    enabled: id !== undefined,
  })
}

export function useCriarLote() {
  const invalidar = useInvalidarAlmoxarifado()
  return useMutation({
    mutationFn: (dados: CriarLoteInput) => http.post('/almoxarifado/lotes', loteSchema, dados),
    onSuccess: invalidar,
  })
}
