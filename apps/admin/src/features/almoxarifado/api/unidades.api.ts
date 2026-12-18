import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import {
  movimentoSchema,
  paginadoSchema,
  unidadeResumoSchema,
  unidadeSchema,
  type UnidadeResumo,
} from '@becas/shared'
import { http } from '@/lib/http'
import type { ParamsLista } from './consulta'

const listaSchema = paginadoSchema(unidadeResumoSchema)
const movimentosSchema = paginadoSchema(movimentoSchema)

export function useUnidades(params: ParamsLista) {
  return useQuery({
    queryKey: ['almoxarifado', 'unidades', params],
    queryFn: () => http.get('/almoxarifado/unidades', listaSchema, params),
    placeholderData: keepPreviousData,
  })
}

export function useUnidade(id: string | undefined) {
  return useQuery({
    queryKey: ['almoxarifado', 'unidades', 'detalhe', id],
    queryFn: () => http.get(`/almoxarifado/unidades/${id ?? ''}`, unidadeSchema),
    enabled: id !== undefined,
  })
}

const TAMANHO_PAGINA_MOVIMENTOS = 20

/**
 * Livro da unidade, do mais novo para o mais antigo, em páginas ("Carregar mais"). As URLs das
 * fotos valem 15 minutos: nada daqui é guardado por mais tempo que o cache da consulta, e
 * recarregar a consulta traz URLs novas.
 */
export function useMovimentosDaUnidade(
  id: string | undefined,
  opcoes: { comFotos?: boolean } = {},
) {
  return useInfiniteQuery({
    queryKey: ['almoxarifado', 'unidades', 'movimentos', id, opcoes.comFotos ?? false],
    queryFn: ({ pageParam }) =>
      http.get(`/almoxarifado/unidades/${id ?? ''}/movimentos`, movimentosSchema, {
        page: pageParam,
        pageSize: TAMANHO_PAGINA_MOVIMENTOS,
        comFotos: opcoes.comFotos ? true : undefined,
      }),
    initialPageParam: 1,
    getNextPageParam: (ultima) =>
      ultima.meta.page < ultima.meta.totalPages ? ultima.meta.page + 1 : undefined,
    enabled: id !== undefined,
    // As miniaturas usam URLs assinadas de 15 minutos: não deixa a consulta velha na tela por mais que isso.
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  })
}

/** Busca uma unidade pelo código lido (a API normaliza; 404 quando não existe). */
export function buscarUnidadePorCodigo(codigo: string): Promise<UnidadeResumo> {
  return http.get(
    `/almoxarifado/unidades/por-codigo/${encodeURIComponent(codigo)}`,
    unidadeResumoSchema,
  )
}
