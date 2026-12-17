import { createContext, useContext, useEffect } from 'react'

/**
 * Proteção contra descarte acidental. O `Dialog` de `components/ui/dialog`
 * fornece este contexto; o formulário dentro dele informa se foi alterado, e
 * fechar pelo X, Esc ou Cancelar pede confirmação.
 */
export interface DescarteContexto {
  setAlterado: (alterado: boolean) => void
  /** Fecha o modal, perguntando antes se houver alterações. */
  fechar: () => void
}

export const DescarteContext = createContext<DescarteContexto | null>(null)

function nada(): void {
  return undefined
}

/**
 * Liga a proteção ao formulário do modal. Passe `formState.isDirty` e use o
 * `fechar` devolvido no botão Cancelar; o submit continua fechando direto.
 * Fora de um `Dialog`, `fechar` cai no `fallback`.
 */
export function useDescarteProtegido(alterado: boolean, fallback?: () => void): () => void {
  const ctx = useContext(DescarteContext)
  const setAlterado = ctx?.setAlterado
  useEffect(() => {
    if (!setAlterado) return
    setAlterado(alterado)
    return () => setAlterado(false)
  }, [alterado, setAlterado])
  return ctx?.fechar ?? fallback ?? nada
}
