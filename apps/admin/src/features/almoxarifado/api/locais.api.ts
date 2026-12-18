import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import {
  localSchema,
  locaisSchema,
  type AtualizarLocalInput,
  type CriarLocalInput,
} from '@becas/shared'
import { http } from '@/lib/http'
import { useInvalidarAlmoxarifado } from './consulta'

/** A árvore inteira, achatada, sem paginação. Chave única: todo mundo reaproveita o cache. */
export function useLocais() {
  return useQuery({
    queryKey: ['almoxarifado', 'locais'],
    queryFn: () => http.get('/almoxarifado/locais', locaisSchema),
    select: (resposta) => resposta.data,
    placeholderData: keepPreviousData,
  })
}

export function useCriarLocal() {
  const invalidar = useInvalidarAlmoxarifado()
  return useMutation({
    mutationFn: (dados: CriarLocalInput) => http.post('/almoxarifado/locais', localSchema, dados),
    onSuccess: invalidar,
  })
}

export function useAtualizarLocal() {
  const invalidar = useInvalidarAlmoxarifado()
  return useMutation({
    mutationFn: ({ id, dados }: { id: string; dados: AtualizarLocalInput }) =>
      http.patch(`/almoxarifado/locais/${id}`, localSchema, dados),
    onSuccess: invalidar,
  })
}
