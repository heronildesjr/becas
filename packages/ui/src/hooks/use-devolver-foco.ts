import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react'

type AoFechar = (evento: Event) => void

/** O que a devolução precisa do elemento: existir no DOM e aceitar foco. */
export interface AlvoDeFoco {
  isConnected: boolean
  focus: () => void
}

/** O que a escolha do alvo precisa do elemento focado: saber se está dentro de um menu. */
export interface ElementoGuardavel extends AlvoDeFoco {
  closest: (seletor: string) => { getAttribute: (nome: string) => string | null } | null
}

/**
 * Diálogo aberto por item de menu: o item desmonta com o menu, então o foco volta ao gatilho
 * do menu (o conteúdo do menu aponta para ele em `aria-labelledby`). Fora de menu, o próprio elemento.
 */
export function alvoParaGuardar<T extends ElementoGuardavel>(
  ativo: T,
  porId: (id: string) => T | null,
): T {
  const id = ativo.closest('[role="menu"]')?.getAttribute('aria-labelledby')
  return (id ? porId(id) : null) ?? ativo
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
 * estado deixavam o foco no `body`. Use `<GuardaFoco anteriorRef={anteriorRef} />` dentro
 * do conteúdo (ele só monta com o diálogo aberto) e `aoFechar` em `onCloseAutoFocus`.
 */
export function useDevolverFoco(consumidor?: AoFechar) {
  const anteriorRef = useRef<HTMLElement | null>(null)
  const aoFechar = useCallback(
    (evento: Event) => devolverFocoAoFechar(evento, anteriorRef.current, consumidor),
    [consumidor],
  )
  return { anteriorRef, aoFechar }
}

/**
 * Guarda o elemento focado no momento em que o conteúdo do diálogo monta, isto é, ao abrir.
 * O efeito roda antes do do FocusScope, que leva o foco para dentro do diálogo.
 */
export function GuardaFoco({ anteriorRef }: { anteriorRef: RefObject<HTMLElement | null> }): null {
  useLayoutEffect(() => {
    const ativo = document.activeElement
    anteriorRef.current =
      ativo instanceof HTMLElement && ativo !== document.body
        ? alvoParaGuardar<HTMLElement>(ativo, (id) => document.getElementById(id))
        : null
  }, [anteriorRef])
  return null
}
