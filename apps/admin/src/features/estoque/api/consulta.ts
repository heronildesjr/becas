import { useQueryClient } from '@tanstack/react-query'

export type ParamsLista = Record<string, string | number | boolean | undefined>

/** Chave de todas as consultas do estoque. Aprovar contagem e mudar mínimo invalidam tudo daqui. */
export const CHAVE_ESTOQUE = 'estoque'

/** Invalida o estoque e, quando a ação mexe no livro (aprovar contagem), o almoxarifado junto. */
export function useInvalidarEstoque() {
  const qc = useQueryClient()
  return async (opcoes: { almoxarifado?: boolean } = {}) => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: [CHAVE_ESTOQUE] }),
      opcoes.almoxarifado ? qc.invalidateQueries({ queryKey: ['almoxarifado'] }) : undefined,
    ])
  }
}
