import { CONDICOES, type Condicao, type SaldoDaVariante } from '@becas/shared'

/** Filtros da lista de saldos na URL (`useListQuery` pede uma constante de módulo). */
export const FILTROS_SALDOS = ['tipoPecaId', 'localId', 'comSaldo'] as const

export interface ParamsDeSaldos {
  tipoPecaId?: string
  localId?: string
  comSaldo: boolean
}

/**
 * Parâmetros da API a partir da URL. "Só com saldo" vem ligado: só o valor `false` na URL o
 * desliga (o padrão não suja o endereço).
 */
export function paramsDeSaldos(filtros: Readonly<Record<string, string>>): ParamsDeSaldos {
  const params: ParamsDeSaldos = { comSaldo: filtros.comSaldo !== 'false' }
  if ((filtros.tipoPecaId ?? '') !== '') params.tipoPecaId = filtros.tipoPecaId
  if ((filtros.localId ?? '') !== '') params.localId = filtros.localId
  return params
}

/** Há filtro além do padrão (incluindo "Só com saldo" desligado)? Decide entre "vazio" e "nada encontrado". */
export function saldosFiltrados(filtros: Readonly<Record<string, string>>, busca: string): boolean {
  return busca !== '' || FILTROS_SALDOS.some((chave) => (filtros[chave] ?? '') !== '')
}

/** As condições que têm peça em alguma variante da página, na ordem da escala (da melhor para a pior). */
export function condicoesPresentes(
  linhas: readonly Pick<SaldoDaVariante, 'porCondicao'>[],
): Condicao[] {
  return CONDICOES.filter((c) => linhas.some((l) => (l.porCondicao[c] ?? 0) > 0))
}
