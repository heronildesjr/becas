import { useQueryClient } from '@tanstack/react-query'

export type ParamsLista = Record<string, string | number | boolean | undefined>

/** Toda mutação invalida o catálogo inteiro: as contagens cruzam as entidades. */
export function useInvalidarCatalogo() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: ['catalogo'] })
}

/** Parâmetros dos seletores: só registros ativos, até 100, por nome. */
export const PARAMS_OPCOES: ParamsLista = { ativo: true, pageSize: 100, sort: 'nome' }
