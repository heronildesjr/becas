import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import {
  movimentoSchema,
  paginadoSchema,
  saldoDaVarianteSchema,
  saldoDetalheSchema,
  type SaldoDaVariante,
} from '@becas/shared'
import { baixarArquivo, http } from '@/lib/http'
import type { ParamsLista } from './consulta'

const listaSchema = paginadoSchema(saldoDaVarianteSchema)
const movimentosSchema = paginadoSchema(movimentoSchema)

export function useSaldos(params: ParamsLista) {
  return useQuery({
    queryKey: ['almoxarifado', 'saldos', params],
    queryFn: () => http.get('/almoxarifado/saldos', listaSchema, params),
    placeholderData: keepPreviousData,
  })
}

export function useSaldo(varianteId: string | undefined) {
  return useQuery({
    queryKey: ['almoxarifado', 'saldos', 'detalhe', varianteId],
    queryFn: () => http.get(`/almoxarifado/saldos/${varianteId ?? ''}`, saldoDetalheSchema),
    enabled: varianteId !== undefined,
  })
}

const TAMANHO_PAGINA_MOVIMENTOS = 20

/** Livro da variante (mais novo primeiro), em páginas. As URLs de foto valem 15 minutos. */
export function useMovimentosDoSaldo(varianteId: string | undefined) {
  return useInfiniteQuery({
    queryKey: ['almoxarifado', 'saldos', 'movimentos', varianteId],
    queryFn: ({ pageParam }) =>
      http.get(`/almoxarifado/saldos/${varianteId ?? ''}/movimentos`, movimentosSchema, {
        page: pageParam,
        pageSize: TAMANHO_PAGINA_MOVIMENTOS,
      }),
    initialPageParam: 1,
    getNextPageParam: (ultima) =>
      ultima.meta.page < ultima.meta.totalPages ? ultima.meta.page + 1 : undefined,
    enabled: varianteId !== undefined,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  })
}

/** Busca de variante por quantidade para a aba "Por quantidade": as do saldo (todas as ativas, com zeros). */
export async function buscarVariantesDeSaldo(q: string): Promise<SaldoDaVariante[]> {
  const resposta = await http.get('/almoxarifado/saldos', listaSchema, {
    q,
    pageSize: 20,
    sort: 'modelo',
  })
  return resposta.data
}

/**
 * CSV de saldos com a busca, a ordem e os filtros da tela (sem página: vão todas as linhas).
 * Acima do teto de linhas o servidor responde 409 com a mensagem, que vira o toast do botão.
 */
export async function exportarSaldos(params: ParamsLista): Promise<Blob> {
  const filtros = { ...params, page: undefined, pageSize: undefined }
  return (await baixarArquivo('/almoxarifado/saldos/exportar', filtros)).blob
}
