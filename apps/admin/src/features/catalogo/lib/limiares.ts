export type LimiaresLidos = { ok: true; valores: number[] } | { ok: false; erro: string }

/**
 * "10, 25" vira `[10, 25]`; vazio vira `[]`. Vírgula e ponto e vírgula separam. Só
 * confere o formato; ordem, quantidade e faixa são regras do schema do shared.
 */
export function lerLimiares(texto: string): LimiaresLidos {
  const valores: number[] = []
  for (const pedaco of texto.split(/[,;]/)) {
    const parte = pedaco.trim()
    if (parte === '') continue
    if (!/^\d+$/.test(parte)) {
      return { ok: false, erro: `"${parte}" não é um número inteiro. Use algo como 10, 25.` }
    }
    valores.push(Number(parte))
  }
  return { ok: true, valores }
}

/** `[10, 25]` vira "10, 25" (o texto do campo). */
export function formatarLimiares(valores: readonly number[]): string {
  return valores.join(', ')
}

/** `[10, 25]` vira "10 e 25 usos"; vazio vira "-". */
export function descreverLimiares(valores: readonly number[]): string {
  if (valores.length === 0) return '-'
  if (valores.length === 1) return `${valores[0]} ${valores[0] === 1 ? 'uso' : 'usos'}`
  const inicio = valores.slice(0, -1).join(', ')
  return `${inicio} e ${valores[valores.length - 1]} usos`
}
