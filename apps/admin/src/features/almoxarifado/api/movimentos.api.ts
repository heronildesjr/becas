import { useMutation } from '@tanstack/react-query'
import { resultadoMovimentoSchema, type BaixarInput, type MovimentarInput } from '@becas/shared'
import { http } from '@/lib/http'
import { useInvalidarAlmoxarifado } from './consulta'

export function useMovimentar() {
  const invalidar = useInvalidarAlmoxarifado()
  return useMutation({
    mutationFn: (dados: MovimentarInput) =>
      http.post('/almoxarifado/movimentos', resultadoMovimentoSchema, dados),
    onSuccess: invalidar,
  })
}

/** Só o administrador baixa (a API confere o papel). */
export function useBaixar() {
  const invalidar = useInvalidarAlmoxarifado()
  return useMutation({
    mutationFn: (dados: BaixarInput) =>
      http.post('/almoxarifado/baixas', resultadoMovimentoSchema, dados),
    onSuccess: invalidar,
  })
}
