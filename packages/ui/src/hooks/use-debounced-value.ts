import { useEffect, useState } from 'react'

/**
 * Retorna o valor após `delay` ms sem alterações. Usado para busca remota
 * (evita disparar uma requisição a cada tecla).
 */
export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(id)
  }, [value, delay])

  return debounced
}
