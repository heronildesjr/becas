import { chaveTexto } from '@becas/shared'

/** Cores sem repetição pela chave de texto ("Azul royal" e "azul  ROYAL" são a mesma), na ordem em que vieram. */
export function coresUnicas(cores: readonly string[]): string[] {
  const vistas = new Set<string>()
  const unicas: string[] = []
  for (const cor of cores) {
    const chave = chaveTexto(cor)
    if (chave === '' || vistas.has(chave)) continue
    vistas.add(chave)
    unicas.push(cor)
  }
  return unicas
}
