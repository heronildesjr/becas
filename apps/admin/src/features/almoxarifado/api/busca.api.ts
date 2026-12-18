import { useQuery } from '@tanstack/react-query'
import { buscaAlmoxarifadoSchema } from '@becas/shared'
import { http } from '@/lib/http'

/** Unidades (por código) e locais (por nome) para a busca global: de 2 a 40 caracteres. */
export function useBuscaAlmoxarifado(q: string) {
  const termo = q.trim().slice(0, 40)
  return useQuery({
    queryKey: ['almoxarifado', 'busca', termo],
    queryFn: () => http.get('/almoxarifado/busca', buscaAlmoxarifadoSchema, { q: termo }),
    enabled: termo.length >= 2,
  })
}
