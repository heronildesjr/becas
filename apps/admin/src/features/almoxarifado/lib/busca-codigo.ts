import { conferirCodigoLido } from './leitor'

/**
 * O texto da busca parece um código de etiqueta colado ou lido? Tem de passar na conferência do
 * leitor e trazer algum dígito: "saldos" é palavra, "AC-0412" e "B0000018" são códigos.
 * Devolve o código normalizado ou null.
 */
export function codigoDaBusca(texto: string): string | null {
  const conferido = conferirCodigoLido(texto)
  if (!conferido.ok || !/\d/.test(conferido.codigo)) return null
  return conferido.codigo
}
