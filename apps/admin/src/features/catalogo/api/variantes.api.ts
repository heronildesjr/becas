import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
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
import { coresUnicas } from '../lib/cores'
import { useInvalidarCatalogo, type ParamsLista } from './consulta'

const listaSchema = paginadoSchema(varianteSchema)

export function useVariantes(params: ParamsLista) {
  return useQuery({
    queryKey: ['catalogo', 'variantes', params],
    queryFn: () => http.get('/catalogo/variantes', listaSchema, params),
    placeholderData: keepPreviousData,
  })
}

/** Mudar a variante (o estoque mínimo, em especial) mexe nos alertas e no painel de estoque. */
export function useAtualizarVariante() {
  const invalidar = useInvalidarCatalogo()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, dados }: { id: string; dados: AtualizarVarianteInput }) =>
      http.patch(`/catalogo/variantes/${id}`, varianteSchema, dados),
    onSuccess: async () => {
      await Promise.all([invalidar(), qc.invalidateQueries({ queryKey: ['estoque'] })])
    },
  })
}

/**
 * Cores já usadas nas variantes do tipo (e do modelo, se o item do kit tem um), para a cor fixa do
 * item. Até 100 variantes, por cor; a repetição sai pela chave de texto.
 */
export async function buscarCoresDoItem(
  tipoPecaId: string,
  modeloId: string | null,
): Promise<string[]> {
  const resposta = await http.get('/catalogo/variantes', listaSchema, {
    tipoPecaId,
    modeloId: modeloId ?? undefined,
    pageSize: 100,
    sort: 'cor',
  })
  return coresUnicas(resposta.data.map((v) => v.cor))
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
