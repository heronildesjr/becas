import { codigoGeradoValido } from '@becas/shared'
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

/**
 * O Enter da busca global deve virar leitura de código? Nunca rouba a seleção do cmdk quando há
 * resultado na lista: só quando a lista está vazia ou o texto é um código completo (gerado com dígito
 * verificador válido, ou código legado igual ao de uma unidade já achada pela busca).
 * Devolve o código a buscar ou null (deixa o Enter para o cmdk).
 */
export function codigoDoEnter(
  texto: string,
  { temResultados, codigosAchados }: { temResultados: boolean; codigosAchados: readonly string[] },
): string | null {
  const codigo = codigoDaBusca(texto)
  if (codigo === null) return null
  if (!temResultados) return codigo
  if (codigoGeradoValido(codigo)) return codigo
  return codigosAchados.some((achado) => achado.toUpperCase() === codigo) ? codigo : null
}
