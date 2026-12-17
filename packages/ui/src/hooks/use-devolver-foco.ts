import { useCallback, useLayoutEffect, useRef } from 'react'

type AoFechar = (evento: Event) => void

/** O que a devolução precisa do elemento: existir no DOM e aceitar foco. */
export interface AlvoDeFoco {
  isConnected: boolean
  focus: () => void
}

/**
 * Regra de devolução do foco ao fechar. Um `onCloseAutoFocus` do consumidor que chame
 * `preventDefault` tem a palavra final; sem alvo (ou alvo fora do DOM) vale o padrão do Radix.
 */
export function devolverFocoAoFechar(
  evento: Event,
  alvo: AlvoDeFoco | null,
  consumidor?: AoFechar,
): void {
  consumidor?.(evento)
  if (evento.defaultPrevented) return
  if (!alvo || !alvo.isConnected) return
  evento.preventDefault()
  alvo.focus()
}

/**
 * Devolve o foco ao elemento que o tinha quando o diálogo abriu. O Radix só
 * foca o `Trigger`; diálogos abertos por atalho, por botão de linha ou por
 * estado deixavam o foco no `body`.
 */
export function useDevolverFoco(consumidor?: AoFechar): AoFechar {
  const anterior = useRef<HTMLElement | null>(null)

  // Roda antes do efeito do FocusScope, que leva o foco para dentro do diálogo.
  useLayoutEffect(() => {
    const ativo = document.activeElement
    anterior.current = ativo instanceof HTMLElement && ativo !== document.body ? ativo : null
  }, [])

  return useCallback(
    (evento: Event) => devolverFocoAoFechar(evento, anterior.current, consumidor),
    [consumidor],
  )
}
