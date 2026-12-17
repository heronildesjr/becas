import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { ErroApi } from './http-error'

/**
 * Leva os erros de validação do servidor para os campos do formulário. Devolve
 * `true` se algum campo recebeu mensagem; senão o chamador mostra um aviso geral.
 */
export function aplicarErrosDoServidor<T extends FieldValues>(
  erro: unknown,
  setError: UseFormSetError<T>,
  campos: readonly Path<T>[],
): boolean {
  if (!(erro instanceof ErroApi)) return false
  let aplicou = false
  for (const detalhe of erro.details) {
    const campo = campos.find((c) => c === detalhe.path)
    if (campo) {
      setError(campo, { message: detalhe.message })
      aplicou = true
    }
  }
  return aplicou
}
