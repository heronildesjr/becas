import type { ListQuery, Paginado } from '@becas/shared'

type ParametrosPagina = Pick<ListQuery, 'page' | 'pageSize'>

/** Quantos registros pular para chegar à página pedida. */
export function saltar(query: ParametrosPagina): number {
  return (query.page - 1) * query.pageSize
}

export function montarPaginado<T>(
  query: ParametrosPagina,
  total: number,
  linhas: T[],
): Paginado<T> {
  return {
    data: linhas,
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  }
}
