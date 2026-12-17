export interface NoLocal {
  id: string
  paiId: string | null
  nome: string
}

export const PROFUNDIDADE_MAXIMA_LOCAL = 5

/** Nomes da raiz até o local. Vazio se o local não existe. Um laço nos dados não trava a função. */
export function caminhoDoLocal(id: string, locais: ReadonlyMap<string, NoLocal>): string[] {
  const nomes: string[] = []
  const vistos = new Set<string>()
  let atual = locais.get(id)
  while (atual !== undefined && !vistos.has(atual.id)) {
    vistos.add(atual.id)
    nomes.unshift(atual.nome)
    atual = atual.paiId === null ? undefined : locais.get(atual.paiId)
  }
  return nomes
}

/** "Sala do acervo > Arara A" */
export function rotuloCaminho(caminho: readonly string[]): string {
  return caminho.join(' > ')
}

/** O local e tudo o que está abaixo dele (o próprio vem primeiro). */
export function descendentes(id: string, locais: readonly NoLocal[]): string[] {
  const filhosDe = new Map<string, string[]>()
  for (const no of locais) {
    if (no.paiId === null) continue
    const irmaos = filhosDe.get(no.paiId)
    if (irmaos === undefined) filhosDe.set(no.paiId, [no.id])
    else irmaos.push(no.id)
  }
  const resultado: string[] = []
  const vistos = new Set<string>()
  const pilha = [id]
  while (pilha.length > 0) {
    const atual = pilha.shift()
    if (atual === undefined || vistos.has(atual)) continue
    vistos.add(atual)
    resultado.push(atual)
    pilha.push(...(filhosDe.get(atual) ?? []))
  }
  return resultado
}

/** Mover `id` para dentro de `novoPaiId` fecharia um laço (o pai está no próprio ramo, ou é ele mesmo)? */
export function criariaCiclo(
  id: string,
  novoPaiId: string | null,
  locais: readonly NoLocal[],
): boolean {
  if (novoPaiId === null) return false
  return descendentes(id, locais).includes(novoPaiId)
}

/** Nível do local na árvore: a raiz é 1. Zero se o local não existe. */
export function nivel(id: string, locais: ReadonlyMap<string, NoLocal>): number {
  return caminhoDoLocal(id, locais).length
}
