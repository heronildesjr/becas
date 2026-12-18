import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import {
  movimentoSchema,
  paginadoSchema,
  unidadeResumoSchema,
  unidadeSchema,
  type UnidadeResumo,
} from '@becas/shared'
import { baixarArquivo, http } from '@/lib/http'
import {
  chaveDaOrigem,
  codigosNaoEncontrados,
  emBlocos,
  origemTemConsulta,
  type OrigemDeEtiquetas,
} from '../lib/etiquetas-origem'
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

export interface UnidadesParaEtiquetas {
  itens: UnidadeResumo[]
  /** Total que a consulta tem (pode passar do que foi carregado, que para no limite). */
  total: number
  /** Só em consulta por códigos: o que foi pedido e não veio (não existe ou foi baixado). */
  naoEncontrados: string[]
}

const TAMANHO_DA_PAGINA_DE_ETIQUETAS = 100

async function paginasDe(
  params: Record<string, string>,
  limite: number,
): Promise<{ itens: UnidadeResumo[]; total: number }> {
  const itens: UnidadeResumo[] = []
  let total = 0
  for (let pagina = 1; itens.length < limite; pagina += 1) {
    const r = await http.get('/almoxarifado/unidades', listaSchema, {
      ...params,
      sort: 'codigo',
      pageSize: TAMANHO_DA_PAGINA_DE_ETIQUETAS,
      page: pagina,
    })
    total = r.meta.total
    itens.push(...r.data)
    if (pagina >= r.meta.totalPages) break
  }
  return { itens: itens.slice(0, limite), total }
}

/**
 * Unidades a etiquetar: por lote ou filtros (todas as páginas, até o limite) ou por códigos (em
 * blocos de 100, na ordem pedida). A API não mostra baixadas, a não ser que o status peça.
 */
export function useUnidadesParaEtiquetas(origem: OrigemDeEtiquetas, limite: number) {
  return useQuery({
    queryKey: ['almoxarifado', 'unidades', 'etiquetas', chaveDaOrigem(origem), limite],
    enabled: origemTemConsulta(origem),
    queryFn: async (): Promise<UnidadesParaEtiquetas> => {
      if (origem.tipo === 'codigos') {
        const achadas: UnidadeResumo[] = []
        for (const bloco of emBlocos(origem.codigos)) {
          const r = await paginasDe({ codigos: bloco.join(',') }, bloco.length)
          achadas.push(...r.itens)
        }
        const ordem = new Map(origem.codigos.map((c, i) => [c, i]))
        achadas.sort((a, b) => (ordem.get(a.codigo) ?? 0) - (ordem.get(b.codigo) ?? 0))
        return {
          itens: achadas,
          total: achadas.length,
          naoEncontrados: codigosNaoEncontrados(origem.codigos, achadas),
        }
      }
      const params: Record<string, string> = {}
      if (origem.tipo === 'lote') params.loteId = origem.loteId
      else {
        if (origem.tipoPecaId) params.tipoPecaId = origem.tipoPecaId
        if (origem.localId) params.localId = origem.localId
        if (origem.status) params.status = origem.status
      }
      const r = await paginasDe(params, limite)
      return { itens: r.itens, total: r.total, naoEncontrados: [] }
    },
    placeholderData: keepPreviousData,
  })
}

/**
 * CSV de unidades com a busca, a ordem e os filtros da tela (sem página: vão todas as linhas).
 * Acima do teto de linhas o servidor responde 409 com a mensagem, que vira o toast do botão.
 */
export async function exportarUnidades(params: ParamsLista): Promise<Blob> {
  const filtros = { ...params, page: undefined, pageSize: undefined }
  return (await baixarArquivo('/almoxarifado/unidades/exportar', filtros)).blob
}
