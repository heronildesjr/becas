import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'

/**
 * Filtros de tela guardados na URL: abrir um item e voltar mantém o recorte, e
 * o link compartilhado abre igual. Valor igual ao padrão sai da URL. `replace`
 * para não encher o histórico a cada filtro.
 *
 * Para telas que não são lista (as listas usam `useListQuery`). Quem chama
 * passa `padroes` como constante de módulo: um objeto novo a cada render
 * refaria os cálculos derivados a cada render.
 */
export function useFiltrosUrl<K extends string>(padroes: Record<K, string>) {
  const [params, setParams] = useSearchParams()

  const valores = useMemo(() => {
    const v = {} as Record<K, string>
    for (const k of Object.keys(padroes) as K[]) v[k] = params.get(k) ?? padroes[k]
    return v
  }, [params, padroes])

  const definir = useCallback(
    (chave: K, valor: string) =>
      setParams(
        (atual) => {
          const p = new URLSearchParams(atual)
          if (valor === padroes[chave] || valor === '') p.delete(chave)
          else p.set(chave, valor)
          return p
        },
        { replace: true },
      ),
    [setParams, padroes],
  )

  const limpar = useCallback(
    () =>
      setParams(
        (atual) => {
          const p = new URLSearchParams(atual)
          for (const k of Object.keys(padroes)) p.delete(k)
          return p
        },
        { replace: true },
      ),
    [setParams, padroes],
  )

  const filtrado = (Object.keys(padroes) as K[]).some((k) => valores[k] !== padroes[k])

  return { valores, definir, limpar, filtrado }
}
