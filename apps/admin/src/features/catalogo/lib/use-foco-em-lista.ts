import { useCallback, useRef } from 'react'

/** Botões de ação de um item de lista editável, marcados com `data-acao`. */
export type AcaoItem = 'subir' | 'descer' | 'remover'

/**
 * Foco em listas editáveis (tamanhos, itens de kit). Mover ou remover um item remonta ou
 * tira o botão em uso e o foco cairia no `body`; este hook o devolve depois da renderização.
 * A lista (`ul`) recebe `lista`; cada botão leva `data-item-id` e `data-acao`.
 * `focar` tenta as ações na ordem dada e ignora botão desabilitado (ponta da lista).
 */
export function useFocoEmLista() {
  const lista = useRef<HTMLUListElement>(null)

  const focar = useCallback((itemId: string, acoes: readonly AcaoItem[]) => {
    requestAnimationFrame(() => {
      const raiz = lista.current
      if (!raiz) return
      for (const acao of acoes) {
        const botao = Array.from(raiz.querySelectorAll<HTMLButtonElement>('button')).find(
          (b) => b.dataset.itemId === itemId && b.dataset.acao === acao,
        )
        if (botao && !botao.disabled) {
          botao.focus()
          return
        }
      }
    })
  }, [])

  return { lista, focar }
}

/** Ações a tentar depois de mover: a mesma seta e, se ela ficou desabilitada, a outra. */
export function acoesAposMover(acao: 'subir' | 'descer'): readonly AcaoItem[] {
  return acao === 'subir' ? ['subir', 'descer'] : ['descer', 'subir']
}

/** Id do vizinho que ocupa o lugar de um item removido: o seguinte ou, no fim, o anterior. */
export function vizinhoDoRemovido(ids: readonly string[], indice: number): string | undefined {
  return ids[indice + 1] ?? ids[indice - 1]
}
