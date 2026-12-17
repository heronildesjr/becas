import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { ErroApi } from './http-error'

/** O caminho é o próprio prefixo (`itens`) ou começa por ele (`itens.0.qtd`). */
function casaPrefixo(caminho: string, prefixo: string): boolean {
  const base = prefixo.endsWith('.') ? prefixo.slice(0, -1) : prefixo
  return caminho === base || caminho.startsWith(`${base}.`)
}

/**
 * Leva os erros de validação do servidor para os campos do formulário. Devolve
 * `true` se algum campo recebeu mensagem; senão o chamador mostra um aviso geral.
 *
 * `prefixos` cobre listas (`'itens.'`, `'tamanhos.'`): um caminho igual ao prefixo
 * ou iniciado por ele (`itens.0.qtd`) é aplicado como veio.
 */
export function aplicarErrosDoServidor<T extends FieldValues>(
  erro: unknown,
  setError: UseFormSetError<T>,
  campos: readonly Path<T>[],
  prefixos: readonly string[] = [],
): boolean {
  if (!(erro instanceof ErroApi)) return false
  let aplicou = false
  for (const detalhe of erro.details) {
    const campo = campos.find((c) => c === detalhe.path)
    if (campo) {
      setError(campo, { message: detalhe.message })
      aplicou = true
      continue
    }
    if (prefixos.some((p) => casaPrefixo(detalhe.path, p))) {
      // O caminho vem do servidor no mesmo formato do formulário (`tamanhos.2.rotulo`).
      setError(detalhe.path as Path<T>, { message: detalhe.message })
      aplicou = true
    }
  }
  return aplicou
}
