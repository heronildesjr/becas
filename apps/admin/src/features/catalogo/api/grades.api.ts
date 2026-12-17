import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import {
  gradeSchema,
  paginadoSchema,
  type AtualizarGradeInput,
  type CriarGradeInput,
} from '@becas/shared'
import { http } from '@/lib/http'
import { useInvalidarCatalogo, type ParamsLista } from './consulta'

const listaSchema = paginadoSchema(gradeSchema)

export function useGrades(params: ParamsLista) {
  return useQuery({
    queryKey: ['catalogo', 'grades', params],
    queryFn: () => http.get('/catalogo/grades', listaSchema, params),
    placeholderData: keepPreviousData,
  })
}

export function useCriarGrade() {
  const invalidar = useInvalidarCatalogo()
  return useMutation({
    mutationFn: (dados: CriarGradeInput) => http.post('/catalogo/grades', gradeSchema, dados),
    onSuccess: invalidar,
  })
}

export function useAtualizarGrade() {
  const invalidar = useInvalidarCatalogo()
  return useMutation({
    mutationFn: ({ id, dados }: { id: string; dados: AtualizarGradeInput }) =>
      http.patch(`/catalogo/grades/${id}`, gradeSchema, dados),
    onSuccess: invalidar,
  })
}
