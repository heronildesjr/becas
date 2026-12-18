import { useQueryClient } from '@tanstack/react-query'

export type ParamsLista = Record<string, string | number | boolean | undefined>

/**
 * Toda mutação de entrada ou movimento invalida o almoxarifado inteiro (unidades, saldos, locais
 * e resumo mudam juntos) e os tipos do catálogo (o campo `temEstoque` trava o rastreio).
 */
export function useInvalidarAlmoxarifado() {
  const qc = useQueryClient()
  return async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['almoxarifado'] }),
      qc.invalidateQueries({ queryKey: ['catalogo', 'tipos'] }),
    ])
  }
}
