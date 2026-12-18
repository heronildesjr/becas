import { useQuery } from '@tanstack/react-query'
import { resumoAlmoxarifadoSchema } from '@becas/shared'
import { http } from '@/lib/http'

/** Contagens do almoxarifado (locais, lotes, unidades, reavaliações pendentes). Invalida com tudo o mais. */
export function useResumoAlmoxarifado(opcoes: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ['almoxarifado', 'resumo'],
    queryFn: () => http.get('/almoxarifado/resumo', resumoAlmoxarifadoSchema),
    enabled: opcoes.enabled ?? true,
  })
}
