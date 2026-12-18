import { ROTULO_CONDICAO, ROTULO_STATUS, rotuloCaminho, type Local } from '@becas/shared'

/** Filtros da lista de unidades na URL (`useListQuery` pede uma constante de módulo). */
export const FILTROS_UNIDADES = [
  'tipoPecaId',
  'modeloId',
  'tamanhoId',
  'cor',
  'condicao',
  'status',
  'localId',
  'loteId',
  'reavaliacao',
] as const

export type FiltroUnidade = (typeof FILTROS_UNIDADES)[number]

/** Os que moram no popover "Mais filtros" (os outros ficam na barra ou viram selo removível). */
export const FILTROS_DO_POPOVER = [
  'modeloId',
  'tamanhoId',
  'cor',
  'localId',
  'reavaliacao',
] as const

/** Quantos filtros do popover estão ativos (vai no botão "Mais filtros"). */
export function contarFiltrosDoPopover(filtros: Readonly<Record<string, string>>): number {
  return FILTROS_DO_POPOVER.filter((chave) => (filtros[chave] ?? '') !== '').length
}

/** Parâmetros da API: só os filtros com valor, e `reavaliacao` só quando ligado. */
export function paramsDeFiltros(filtros: Readonly<Record<string, string>>): Record<string, string> {
  const params: Record<string, string> = {}
  for (const chave of FILTROS_UNIDADES) {
    const valor = filtros[chave]
    if (valor === undefined || valor === '') continue
    if (chave === 'reavaliacao' && valor !== 'true') continue
    params[chave] = valor
  }
  return params
}

const CONDICOES_VALIDAS = new Set<string>(Object.keys(ROTULO_CONDICAO))
const STATUS_VALIDOS = new Set<string>(Object.keys(ROTULO_STATUS))

/** Lê os filtros da URL e descarta o que a API recusaria (condição ou status desconhecidos). */
export function filtrosSaneados(filtros: Readonly<Record<string, string>>): Record<string, string> {
  const saneados = { ...paramsDeFiltros(filtros) }
  if (saneados.condicao !== undefined && !CONDICOES_VALIDAS.has(saneados.condicao)) {
    delete saneados.condicao
  }
  if (saneados.status !== undefined && !STATUS_VALIDOS.has(saneados.status)) {
    delete saneados.status
  }
  return saneados
}

export interface SeloDeFiltro {
  chave: FiltroUnidade
  rotulo: string
  /** Texto do botão que remove o selo ("Remover filtro: Lote 4"). */
  remover: string
}

/**
 * Selos dos filtros que não têm campo visível na barra: lote (vindo do detalhe da entrada), local
 * (vindo da árvore) e "só pendentes". Cada um tem botão para sair do filtro.
 */
export function selosDeFiltros(
  filtros: Readonly<Record<string, string>>,
  contexto: { locais: readonly Local[]; numeroDoLote?: number },
): SeloDeFiltro[] {
  const selos: SeloDeFiltro[] = []
  if (filtros.loteId) {
    const rotulo = contexto.numeroDoLote === undefined ? 'Lote' : `Lote ${contexto.numeroDoLote}`
    selos.push({ chave: 'loteId', rotulo, remover: `Remover o filtro: ${rotulo}` })
  }
  if (filtros.localId) {
    const local = contexto.locais.find((l) => l.id === filtros.localId)
    const rotulo = `Local: ${local ? rotuloCaminho(local.caminho) : 'escolhido'}`
    selos.push({ chave: 'localId', rotulo, remover: `Remover o filtro: ${rotulo}` })
  }
  if (filtros.reavaliacao === 'true') {
    const rotulo = 'Só pendentes de reavaliação'
    selos.push({ chave: 'reavaliacao', rotulo, remover: `Remover o filtro: ${rotulo}` })
  }
  return selos
}

export const TEXTO_BAIXADAS =
  'Sem escolher um status, as peças baixadas não aparecem. Escolha "Baixada" para vê-las.'
