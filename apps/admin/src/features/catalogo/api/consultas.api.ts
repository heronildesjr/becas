import { useQuery } from '@tanstack/react-query'
import { buscaCatalogoSchema, coresSchema, resumoCatalogoSchema } from '@becas/shared'
import { http } from '@/lib/http'

export function useResumoCatalogo() {
  return useQuery({
    queryKey: ['catalogo', 'resumo'],
    queryFn: () => http.get('/catalogo/resumo', resumoCatalogoSchema),
  })
}

export function useBuscaCatalogo(q: string) {
  return useQuery({
    queryKey: ['catalogo', 'busca', q],
    queryFn: () => http.get('/catalogo/busca', buscaCatalogoSchema, { q }),
    enabled: q.trim().length >= 2,
  })
}

/** Cores já usadas em variantes, para sugestão. */
export function useCores(q: string) {
  return useQuery({
    queryKey: ['catalogo', 'cores', q],
    queryFn: () => http.get('/catalogo/cores', coresSchema, { q }),
    select: (resposta) => resposta.data,
  })
}
