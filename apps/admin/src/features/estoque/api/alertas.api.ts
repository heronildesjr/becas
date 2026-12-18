import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { alertaMinimoSchema, paginadoSchema } from '@becas/shared'
import { http } from '@/lib/http'
import { CHAVE_ESTOQUE, type ParamsLista } from './consulta'

const listaSchema = paginadoSchema(alertaMinimoSchema)

/** Variantes abaixo do mínimo: zeradas primeiro, depois da que mais falta (ordem do servidor). */
export function useAlertas(params: ParamsLista) {
  return useQuery({
    queryKey: [CHAVE_ESTOQUE, 'alertas', params],
    queryFn: () => http.get('/estoque/alertas', listaSchema, params),
    placeholderData: keepPreviousData,
  })
}
