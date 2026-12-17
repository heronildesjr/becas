import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import type { ListQuery } from '@becas/shared'

export interface ListControls {
  /** Busca, ordenação e página, no formato do `listQuerySchema` da API. */
  query: ListQuery
  /** Só os filtros ativos (valor não vazio). */
  filters: Record<string, string>
  setSearch: (q: string) => void
  toggleSort: (field: string) => void
  setPage: (page: number) => void
  setPageSize: (pageSize: number) => void
  setFilter: (key: string, value: string | undefined) => void
  /** Há busca ou filtro ativo (estado vazio diferente do "ainda não há nada"). */
  filtrado: boolean
  /** Zera busca e filtros e volta para a página 1. */
  limparFiltros: () => void
}

export interface ListQueryOpcoes {
  /** Nomes dos filtros extras da tela. Passe constante de módulo. */
  filtros?: readonly string[]
  pageSize?: number
  sort?: string
  order?: 'asc' | 'desc'
}

const SEM_FILTROS: readonly string[] = []

function inteiroPositivo(valor: string | null, padrao: number): number {
  const n = Number(valor)
  return valor !== null && Number.isInteger(n) && n >= 1 ? n : padrao
}

function definirOuLimpar(p: URLSearchParams, chave: string, valor: string, padrao: string) {
  if (valor === '' || valor === padrao) p.delete(chave)
  else p.set(chave, valor)
}

/**
 * Estado de listagem na URL: busca, ordenação, página e filtros ficam em
 * `?q=&sort=&order=&page=&pageSize=` (mais os filtros declarados). Voltar de um
 * detalhe mantém o recorte e o link compartilhado abre igual. Valor igual ao
 * padrão sai da URL e `replace` evita encher o histórico. Buscar, filtrar,
 * ordenar ou mudar o tamanho volta para a página 1, numa única atualização.
 * Os padrões são os do `listQuerySchema`: página 1, 20 por página, ordem
 * crescente.
 */
export function useListQuery(opcoes: ListQueryOpcoes = {}): ListControls {
  const {
    filtros = SEM_FILTROS,
    pageSize: pageSizePadrao = 20,
    sort: sortPadrao,
    order: ordemPadrao = 'asc',
  } = opcoes
  const [params, setParams] = useSearchParams()

  const atualizar = useCallback(
    (mudar: (p: URLSearchParams) => void) =>
      setParams(
        (atual) => {
          const p = new URLSearchParams(atual)
          mudar(p)
          return p
        },
        { replace: true },
      ),
    [setParams],
  )

  const query = useMemo<ListQuery>(() => {
    const ordem = params.get('order')
    return {
      page: inteiroPositivo(params.get('page'), 1),
      pageSize: inteiroPositivo(params.get('pageSize'), pageSizePadrao),
      q: params.get('q') ?? '',
      sort: params.get('sort') ?? sortPadrao,
      order: ordem === 'asc' || ordem === 'desc' ? ordem : ordemPadrao,
    }
  }, [params, pageSizePadrao, sortPadrao, ordemPadrao])

  const filters = useMemo(() => {
    const ativos: Record<string, string> = {}
    for (const chave of filtros) {
      const valor = params.get(chave)
      if (valor) ativos[chave] = valor
    }
    return ativos
  }, [params, filtros])

  const setSearch = useCallback(
    (q: string) =>
      atualizar((p) => {
        definirOuLimpar(p, 'q', q, '')
        p.delete('page')
      }),
    [atualizar],
  )

  const setPage = useCallback(
    (page: number) => atualizar((p) => definirOuLimpar(p, 'page', String(page), '1')),
    [atualizar],
  )

  const setPageSize = useCallback(
    (pageSize: number) =>
      atualizar((p) => {
        definirOuLimpar(p, 'pageSize', String(pageSize), String(pageSizePadrao))
        p.delete('page')
      }),
    [atualizar, pageSizePadrao],
  )

  const toggleSort = useCallback(
    (field: string) =>
      atualizar((p) => {
        const atual = p.get('sort') ?? sortPadrao
        const ordemAtual =
          p.get('order') === 'desc' ? 'desc' : p.get('order') === 'asc' ? 'asc' : ordemPadrao
        const proxima = atual === field && ordemAtual === 'asc' ? 'desc' : 'asc'
        definirOuLimpar(p, 'sort', field, sortPadrao ?? '')
        definirOuLimpar(p, 'order', proxima, ordemPadrao)
        p.delete('page')
      }),
    [atualizar, sortPadrao, ordemPadrao],
  )

  const setFilter = useCallback(
    (chave: string, valor: string | undefined) =>
      atualizar((p) => {
        definirOuLimpar(p, chave, valor ?? '', '')
        p.delete('page')
      }),
    [atualizar],
  )

  const limparFiltros = useCallback(
    () =>
      atualizar((p) => {
        p.delete('q')
        p.delete('page')
        for (const chave of filtros) p.delete(chave)
      }),
    [atualizar, filtros],
  )

  const filtrado = query.q.trim() !== '' || Object.keys(filters).length > 0

  return useMemo(
    () => ({
      query,
      filters,
      setSearch,
      toggleSort,
      setPage,
      setPageSize,
      setFilter,
      filtrado,
      limparFiltros,
    }),
    [
      query,
      filters,
      setSearch,
      toggleSort,
      setPage,
      setPageSize,
      setFilter,
      filtrado,
      limparFiltros,
    ],
  )
}
