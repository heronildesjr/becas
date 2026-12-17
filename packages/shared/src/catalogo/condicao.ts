import { CONDICOES, type Condicao } from './enums'

/** Posição na escala, da melhor (0) para a pior. */
export function indiceCondicao(condicao: Condicao): number {
  return CONDICOES.indexOf(condicao)
}

/** A peça em `condicao` atende uma exigência mínima de `minima`? */
export function condicaoAtende(condicao: Condicao, minima: Condicao): boolean {
  return indiceCondicao(condicao) <= indiceCondicao(minima)
}

/** A mais exigente (a melhor) das duas. */
export function maisExigente(a: Condicao, b: Condicao): Condicao {
  return indiceCondicao(a) <= indiceCondicao(b) ? a : b
}

/** Mínima efetiva do item: a mais exigente entre a dele e a do tipo; `null` herda a do tipo. */
export function condicaoMinimaEfetiva(doItem: Condicao | null, doTipo: Condicao): Condicao {
  return doItem === null ? doTipo : maisExigente(doItem, doTipo)
}

/** Opções válidas para o item de kit: a do tipo e as mais exigentes que ela. */
export function condicoesAPartirDe(minimaDoTipo: Condicao): Condicao[] {
  return CONDICOES.filter((c) => condicaoAtende(c, minimaDoTipo))
}
