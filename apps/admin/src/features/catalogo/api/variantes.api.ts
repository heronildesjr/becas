import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import {
  gerarVariantesSchema,
  paginadoSchema,
  previaVariantesSchema,
  resultadoLoteSchema,
  varianteSchema,
  type AtualizarVarianteInput,
  type GerarVariantesInput,
} from '@becas/shared'
import { http } from '@/lib/http'
import { useInvalidarCatalogo, type ParamsLista } from './consulta'

const listaSchema = paginadoSchema(varianteSchema)

export function useVariantes(params: ParamsLista) {
  return useQuery({
    queryKey: ['catalogo', 'variantes', params],
    queryFn: () => http.get('/catalogo/variantes', listaSchema, params),
    placeholderData: keepPreviousData,
  })
}

export function useAtualizarVariante() {
  const invalidar = useInvalidarCatalogo()
  return useMutation({
    mutationFn: ({ id, dados }: { id: string; dados: AtualizarVarianteInput }) =>
      http.patch(`/catalogo/variantes/${id}`, varianteSchema, dados),
    onSuccess: invalidar,
  })
}

export function useGerarVariantes() {
  const invalidar = useInvalidarCatalogo()
  return useMutation({
    mutationFn: (dados: GerarVariantesInput) =>
      http.post('/catalogo/variantes/lote', resultadoLoteSchema, dados),
    onSuccess: invalidar,
  })
}

/** Prévia do lote: não grava. Só consulta com a seleção completa e válida. */
export function usePreviaVariantes(dados: GerarVariantesInput, habilitada: boolean) {
  return useQuery({
    queryKey: ['catalogo', 'variantes', 'previa', dados],
    queryFn: () => http.post('/catalogo/variantes/lote/previa', previaVariantesSchema, dados),
    enabled: habilitada && gerarVariantesSchema.safeParse(dados).success,
    placeholderData: keepPreviousData,
    retry: false,
  })
}
