import {
  ROTULO_SITUACAO_ITEM,
  type ItemContagem,
  type ResultadoAprovacao,
  type ResumoContagem,
  type SituacaoItem,
} from '@becas/shared'
import { pluralizar } from '@/features/almoxarifado'

/** Ordem dos grupos na aba: o que muda o estoque primeiro, o que fica de fora depois. */
export const ORDEM_DOS_GRUPOS: readonly SituacaoItem[] = [
  'FALTA',
  'SOBRA',
  'LOCAL',
  'ALTERADO',
  'PENDENCIA',
]

export const DESCRICAO_DO_GRUPO: Record<SituacaoItem, string> = {
  FALTA:
    'O sistema tinha e a contagem não achou. Na aprovação, peça com etiqueta vai para extraviada e o saldo por quantidade diminui.',
  SOBRA:
    'A contagem achou mais do que o sistema tinha. Na aprovação, peça extraviada volta e o saldo por quantidade aumenta.',
  LOCAL: 'Peça achada em outro local. Na aprovação vira transferência para o local onde foi lida.',
  ALTERADO:
    'Teve movimento depois de contada: fica fora do ajuste. Reabra a contagem e conte de novo para ajustar.',
  PENDENCIA:
    'Precisa de uma ação fora da contagem (registrar o retorno, reativar o local). Não entra no ajuste.',
  OK: 'Confere com o sistema.',
}

/** Na contagem aprovada o ajuste já aconteceu: o mesmo texto no passado (F3-INVENTARIO-14). */
export const DESCRICAO_DO_GRUPO_APROVADA: Record<SituacaoItem, string> = {
  FALTA:
    'O sistema tinha e a contagem não achou. Na aprovação, a peça com etiqueta foi para extraviada e o saldo por quantidade diminuiu.',
  SOBRA:
    'A contagem achou mais do que o sistema tinha. Na aprovação, a peça extraviada voltou e o saldo por quantidade aumentou.',
  LOCAL: 'Peça achada em outro local. Na aprovação foi transferida para o local onde foi lida.',
  ALTERADO: 'Teve movimento depois de contada: ficou fora do ajuste.',
  PENDENCIA: 'Precisava de uma ação fora da contagem: ficou fora do ajuste.',
  OK: 'Conferiu com o sistema.',
}

export interface GrupoDeDivergencia {
  situacao: SituacaoItem
  rotulo: string
  total: number
}

/** Grupos com itens, na ordem da aba. Sem resumo (cega aberta), nenhum. */
export function gruposDoResumo(resumo: ResumoContagem | undefined): GrupoDeDivergencia[] {
  if (!resumo) return []
  return ORDEM_DOS_GRUPOS.map((situacao) => ({
    situacao,
    rotulo: ROTULO_SITUACAO_ITEM[situacao],
    total: resumo[situacao] ?? 0,
  })).filter((g) => g.total > 0)
}

function juntar(partes: readonly string[]): string {
  if (partes.length <= 1) return partes.join('')
  return `${partes.slice(0, -1).join(', ')} e ${partes[partes.length - 1] ?? ''}`
}

/**
 * Texto do diálogo de aprovação: "Ajusta 3 itens em falta, 1 item com sobra e 2 transferências de
 * local. 2 itens mudaram durante a contagem e ficam fora. Não dá para desfazer."
 */
export function fraseDaAprovacao(resumo: ResumoContagem | undefined): string {
  const r = (s: SituacaoItem) => resumo?.[s] ?? 0
  const ajustes = [
    r('FALTA') > 0 ? pluralizar(r('FALTA'), 'item em falta', 'itens em falta') : null,
    r('SOBRA') > 0 ? pluralizar(r('SOBRA'), 'item com sobra', 'itens com sobra') : null,
    r('LOCAL') > 0
      ? pluralizar(r('LOCAL'), 'transferência de local', 'transferências de local')
      : null,
  ].filter((p): p is string => p !== null)
  const frases = [
    ajustes.length > 0
      ? `Ajusta ${juntar(ajustes)}.`
      : 'Nada a ajustar: a contagem confere com o sistema.',
  ]
  if (r('ALTERADO') > 0) {
    frases.push(
      `${pluralizar(r('ALTERADO'), 'item mudou', 'itens mudaram')} durante a contagem e ${r('ALTERADO') === 1 ? 'fica' : 'ficam'} fora.`,
    )
  }
  if (r('PENDENCIA') > 0) {
    frases.push(
      `${pluralizar(r('PENDENCIA'), 'pendência fica', 'pendências ficam')} fora do ajuste.`,
    )
  }
  frases.push('Não dá para desfazer.')
  return frases.join(' ')
}

/** Toast depois de aprovar, com os números que o servidor de fato gerou. */
export function fraseDoResultado(
  resultado: Pick<ResultadoAprovacao, 'movimentos' | 'foraDoAjuste'>,
): string {
  const { faltas, sobras, transferencias } = resultado.movimentos
  const partes = [
    faltas > 0 ? pluralizar(faltas, 'falta', 'faltas') : null,
    sobras > 0 ? pluralizar(sobras, 'sobra', 'sobras') : null,
    transferencias > 0 ? pluralizar(transferencias, 'transferência', 'transferências') : null,
  ].filter((p): p is string => p !== null)
  const base =
    partes.length > 0 ? `Estoque ajustado: ${juntar(partes)}.` : 'Contagem aprovada sem ajuste.'
  const fora = resultado.foraDoAjuste.alterados + resultado.foraDoAjuste.pendencias
  return fora > 0 ? `${base} ${pluralizar(fora, 'item ficou', 'itens ficaram')} fora.` : base
}

/** Nome do item: o código da peça, ou a variante do grupo por quantidade. */
export function nomeDoItem(item: ItemContagem): string {
  return item.unidade ? item.unidade.codigo : item.variante.rotulo
}

/** "No sistema 8 · Contadas 6 · Diferença -2"; só o que veio. */
export function numerosDoItem(item: ItemContagem): string {
  const partes: string[] = []
  if (item.qtdSistema !== undefined) partes.push(`No sistema ${item.qtdSistema}`)
  partes.push(`Contadas ${item.qtdContada ?? '-'}`)
  if (item.divergencia !== undefined && item.divergencia !== null) {
    partes.push(`Diferença ${item.divergencia > 0 ? '+' : ''}${item.divergencia}`)
  }
  return partes.join(' · ')
}

/**
 * "Sistema: Sala > Arara A → Contada: Sala > Arara B" quando a peça foi contada em outro local;
 * senão, o local só.
 */
export function locaisDoItem(item: ItemContagem): string {
  const sistema = item.local?.caminho ?? null
  const contado = item.localContado?.caminho ?? null
  if (sistema && contado && sistema !== contado) return `Sistema: ${sistema} → Contada: ${contado}`
  return contado ?? sistema ?? '-'
}
