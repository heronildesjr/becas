import { chaveTexto, normalizarEspacos } from '@becas/shared'

export interface RotulosLidos {
  /** Rótulos novos, aparados e sem repetição (pela chave) entre si e contra os existentes. */
  novos: string[]
  /** Rótulos ignorados por já existirem na lista ou no próprio texto. */
  repetidos: string[]
}

/**
 * Lê "PP, P, M" em rótulos. Vírgula (e ponto e vírgula) separam; espaços sobrando
 * são colapsados; repetição pela chave (sem acento nem caixa) é descartada.
 */
export function lerRotulos(texto: string, existentes: readonly string[]): RotulosLidos {
  const vistos = new Set(existentes.map(chaveTexto))
  const novos: string[] = []
  const repetidos: string[] = []
  for (const pedaco of texto.split(/[,;]/)) {
    const rotulo = normalizarEspacos(pedaco)
    if (rotulo === '') continue
    const chave = chaveTexto(rotulo)
    if (vistos.has(chave)) {
      repetidos.push(rotulo)
      continue
    }
    vistos.add(chave)
    novos.push(rotulo)
  }
  return { novos, repetidos }
}

/** "PP · P · M · G", truncado com o total quando passa de `limite`. */
export function resumirTamanhos(rotulos: readonly string[], limite = 10): string {
  if (rotulos.length === 0) return '-'
  if (rotulos.length <= limite) return rotulos.join(' · ')
  return `${rotulos.slice(0, limite).join(' · ')} · ... (${rotulos.length} no total)`
}
