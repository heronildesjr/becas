import {
  ROTULO_RECORTE,
  fraseDoPatamar,
  type MontaveisDoKit,
  type MontaveisPorCor,
  type Recorte,
  type ResultadoRecorte,
} from '@becas/shared'
import { pluralizar } from '@/features/almoxarifado/lib/rotulos'

/** A cor pedida (pela URL) ou, sem ela ou se não existir mais, a de maior total (a primeira). */
export function corEscolhida(
  kit: MontaveisDoKit,
  cor: string | null | undefined,
): MontaveisPorCor | undefined {
  return kit.cores.find((c) => c.cor !== null && c.cor === cor) ?? kit.cores[0]
}

/** O kit pedido pela URL ou o primeiro ativo (a lista vem por nome). */
export function kitEscolhido(
  kits: readonly MontaveisDoKit[],
  kitId: string | null | undefined,
): MontaveisDoKit | undefined {
  return kits.find((k) => k.kit.id === kitId) ?? kits[0]
}

/**
 * Legenda do cartão "Becas completas agora", a mesma no Início e no painel (F3-PAINEL-04,
 * F3-INICIO-02, F3-SHELL-03): "Kit Beca completa, cor Azul royal. No acervo apto total: 9".
 */
export function legendaDosMontaveis(
  kit: Pick<MontaveisDoKit, 'kit'>,
  porCor: Pick<MontaveisPorCor, 'cor' | 'recortes'>,
): string {
  const cor = porCor.cor ? `, cor ${porCor.cor}` : ''
  return `Kit ${kit.kit.nome}${cor}. No acervo apto total: ${porCor.recortes.ACERVO.total}`
}

/** O kit tem cor de turma (item `POR_TURMA`) com alguma cor achada no estoque? */
export function temCorDeTurma(kit: MontaveisDoKit): boolean {
  return kit.cores.some((c) => c.cor !== null)
}

export function textoDoTotal(total: number): string {
  return pluralizar(total, 'beca completa', 'becas completas')
}

/** "Peça-gargalo: Faixa" e, havendo empate, "Peça-gargalo: Faixa (empatada com Capelo)". */
export function textoDoGargalo(resultado: ResultadoRecorte): string {
  const [principal, ...empatados] = resultado.gargalos
  if (!principal) return 'Sem item obrigatório: o kit não tem peça-gargalo'
  const empate =
    empatados.length > 0 ? ` (empatada com ${empatados.map((g) => g.rotulo).join(', ')})` : ''
  return `Peça-gargalo: ${principal.rotulo}${empate}`
}

/** Próximo patamar em frase, ou o porquê de não haver. */
export function textoDoProximo(resultado: ResultadoRecorte): string {
  return resultado.proximo ? fraseDoPatamar(resultado.proximo) : 'Sem próximo patamar a mostrar.'
}

export interface LinhaDoItem {
  itemId: string
  rotulo: string
  obrigatorio: boolean
  qtdPorKit: number
  aptas: number
  kits: number
  sobra: number
  gargalo: boolean
  /** Só no opcional: "Entra em 1 dos 4 kits". */
  observacao: string | null
}

/** Linhas da tabela de itens: gargalo marcado em texto, opcional com quantos kits ele completa. */
export function linhasDosItens(resultado: ResultadoRecorte): LinhaDoItem[] {
  const gargalos = new Set(resultado.gargalos.map((g) => g.itemId))
  return resultado.itens.map((item) => ({
    itemId: item.itemId,
    rotulo: item.rotulo,
    obrigatorio: item.obrigatorio,
    qtdPorKit: item.qtdPorKit,
    aptas: item.aptas,
    kits: item.kits,
    sobra: item.sobra,
    gargalo: gargalos.has(item.itemId),
    // sem kit nenhum, "Entra em 0 dos 0 kits" não diz nada (F3-PAINEL-08)
    observacao:
      item.obrigatorio || resultado.total === 0
        ? null
        : `Entra em ${Math.min(item.kits, resultado.total)} dos ${resultado.total} kits`,
  }))
}

export interface LinhaDoTamanho {
  tamanhoId: string
  rotulo: string
  total: number
  gargalo: string
  proximo: string
}

export interface TabelaDoTamanho {
  itemId: string
  rotulo: string
  linhas: LinhaDoTamanho[]
}

/** Por tamanho: "se todos os kits fossem com beca M". Os valores não somam o total. */
export function tabelasPorTamanho(resultado: ResultadoRecorte): TabelaDoTamanho[] {
  return resultado.porTamanho.map((item) => ({
    itemId: item.itemId,
    rotulo: item.rotulo,
    linhas: item.tamanhos.map((t) => ({
      tamanhoId: t.tamanhoId,
      rotulo: t.rotulo,
      total: t.total,
      gargalo:
        t.gargalos
          .map((g) => (g.tamanho === null ? g.rotulo : `${g.rotulo} tam. ${g.tamanho}`))
          .join(', ') || '-',
      proximo: t.proximo ? fraseDoPatamar(t.proximo) : '-',
    })),
  }))
}

/** Frase da região viva quando kit, cor ou recorte mudam. */
export function anunciarMontaveis(
  kit: string,
  cor: string | null,
  recorte: Recorte,
  resultado: ResultadoRecorte,
): string {
  const daCor = cor === null ? '' : ` na cor ${cor}`
  return `${kit}${daCor}, ${ROTULO_RECORTE[recorte].toLowerCase()}: ${textoDoTotal(resultado.total)}. ${textoDoGargalo(resultado)}.`
}
