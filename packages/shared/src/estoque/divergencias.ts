import { ROTULO_STATUS, type StatusUnidade } from '../almoxarifado/enums'
import type { AlvoSaldo } from '../almoxarifado/movimento.schemas'
import type { Condicao } from '../catalogo/enums'
import type { OrigemItemContagem, SituacaoItem } from './enums'

/**
 * Classificação de divergências de inventário (§2.3, §2.4 e §2.5 do plano da F3, D-091, D-093).
 * Funções puras: a API lê o estado atual na transação da aprovação, classifica cada item e manda
 * ao motor só o que `montarAjuste` devolve.
 */

// Marca e "mexeu depois da contagem" (§2.3)

/** A marca do item: o `max(seq)` de quando foi contado, ou o da abertura se não foi. */
export function marcaDoItem(item: { seqContagem: number | null }, seqAbertura: number): number {
  return item.seqContagem ?? seqAbertura
}

/** O que um movimento precisa ter para decidir se toca um item. */
export interface MovimentoParaMarca {
  seq: number
  unidadeId: string | null
  varianteId: string
  condicaoDe: Condicao | null
  condicaoPara: Condicao | null
  localDeId: string | null
  localParaId: string | null
}

/** O alvo de um item: unidade por id; balde por variante, condição e local. */
export interface AlvoDoItem {
  unidadeId: string | null
  varianteId: string
  condicao: Condicao
  localId: string | null
}

/**
 * O movimento toca o alvo? Unidade: mesmo `unidade_id`. Balde: mesma variante e, do lado de ou do
 * lado para, a mesma condição e o mesmo local.
 */
export function movimentoTocaItem(alvo: AlvoDoItem, movimento: MovimentoParaMarca): boolean {
  if (alvo.unidadeId !== null) return movimento.unidadeId === alvo.unidadeId
  if (movimento.unidadeId !== null || movimento.varianteId !== alvo.varianteId) return false
  const peloDe = movimento.condicaoDe === alvo.condicao && movimento.localDeId === alvo.localId
  const peloPara =
    movimento.condicaoPara === alvo.condicao && movimento.localParaId === alvo.localId
  return peloDe || peloPara
}

/** Alterado: algum movimento do alvo tem `seq` maior que a marca. */
export function itemAlterado(marca: number, movimentosDoAlvo: readonly { seq: number }[]): boolean {
  return movimentosDoAlvo.some((movimento) => movimento.seq > marca)
}

// Recusa na leitura (casos 8, 9 e 10 do §2.4: não viram item)

export interface UnidadeLida {
  status: StatusUnidade
  tipoPecaId: string
  tipoNome: string
}

export interface RecusaDeLeitura {
  caso: 8 | 9 | 10
  /** 400 para código que não existe; 409 para os demais. */
  status: 400 | 409
  mensagem: string
}

/**
 * Por que a leitura de um código é recusada, ou `null` se ela vale. `unidade` nulo é código que
 * não existe; `tipoPecaIdDoEscopo` nulo é contagem sem tipo.
 */
export function recusaDaLeitura(
  unidade: UnidadeLida | null,
  tipoPecaIdDoEscopo: string | null,
): RecusaDeLeitura | null {
  if (unidade === null) {
    return { caso: 9, status: 400, mensagem: 'Código não encontrado' }
  }
  if (unidade.status === 'BAIXADA') {
    return {
      caso: 8,
      status: 409,
      mensagem: 'Peça baixada: corrija com nova entrada de acervo',
    }
  }
  if (tipoPecaIdDoEscopo !== null && unidade.tipoPecaId !== tipoPecaIdDoEscopo) {
    return {
      caso: 10,
      status: 409,
      mensagem: `Fora do escopo desta contagem: ${unidade.tipoNome}`,
    }
  }
  return null
}

// Classificação (§2.4)

export interface ItemParaClassificar extends AlvoDoItem {
  origem: OrigemItemContagem
  /** Unidade: onde foi lida. Balde: igual ao `localId`. */
  localContadoId: string | null
  qtdSistema: number
  /**
   * Item já contado. Unidade: 1 lida, 0 não lida (gravado no encerramento). O item ainda não
   * contado (só existe com a contagem aberta) vai a `classificarNaoContado`.
   */
  qtdContada: number
}

/** O estado atual da peça, lido na transação da aprovação. */
export type EstadoAtual =
  | { rastreio: 'UNITARIO'; status: StatusUnidade; localId: string | null }
  | { rastreio: 'QUANTIDADE'; qtd: number }

export interface ContextoClassificacao {
  /** Há movimento do alvo depois da marca (§2.3). */
  alterado: boolean
  /** Locais do escopo congelado; nulo na contagem só por tipo (qualquer local). */
  locaisDoEscopo: ReadonlySet<string> | null
  /** Locais inativos agora. */
  locaisInativos: ReadonlySet<string>
}

export type AcaoDeAjuste =
  | { tipo: 'FALTA_UNIDADE'; unidadeId: string }
  | { tipo: 'SOBRA_UNIDADE'; unidadeId: string; localParaId: string }
  | { tipo: 'TRANSFERENCIA'; unidadeId: string; localParaId: string }
  | { tipo: 'FALTA_SALDO'; varianteId: string; condicao: Condicao; localId: string; qtd: number }
  | { tipo: 'SOBRA_SALDO'; varianteId: string; condicao: Condicao; localId: string; qtd: number }

export interface ItemClassificado {
  situacao: SituacaoItem
  /** O que a aprovação faz; nulo quando não faz nada. */
  acao: AcaoDeAjuste | null
  /** Caso 15: o local de destino está inativo e a aprovação fica barrada. */
  bloqueio: { localId: string } | null
  /** Contado menos atual; nulo quando não há conta confiável (alterado, sem contagem). */
  divergencia: number | null
  /** Quantidade atual no sistema: unidade 1 se disponível ou separada, senão 0; balde, a `qtd`. */
  qtdSistemaFinal: number
  /** Linha da tabela do §2.4; nulo nas combinações fora dela (que nunca geram ação). */
  caso: number | null
  /** Explicação para pendência e alteração. */
  texto: string | null
}

export const TEXTO_ALTERADO = 'Mudou durante a contagem: recontar'

/** Mensagem do caso 15, com o nome do local. */
export function mensagemLocalInativo(nomeLocal: string): string {
  return `O local ${nomeLocal} está inativo: reative ou reconte em outro local`
}

function emEstoque(status: StatusUnidade): boolean {
  return status === 'DISPONIVEL' || status === 'SEPARADA'
}

/** Quantidade atual no sistema: unidade 1 se disponível ou separada, senão 0; balde, a `qtd`. */
export function qtdSistemaAtual(atual: EstadoAtual): number {
  if (atual.rastreio === 'QUANTIDADE') return atual.qtd
  return emEstoque(atual.status) ? 1 : 0
}

function noEscopo(localId: string | null, contexto: ContextoClassificacao): boolean {
  if (localId === null) return false
  return contexto.locaisDoEscopo === null || contexto.locaisDoEscopo.has(localId)
}

function resultado(
  situacao: SituacaoItem,
  caso: number | null,
  qtdSistemaFinal: number,
  divergencia: number | null,
  extras: Partial<Pick<ItemClassificado, 'acao' | 'bloqueio' | 'texto'>> = {},
): ItemClassificado {
  return {
    situacao,
    caso,
    qtdSistemaFinal,
    divergencia,
    acao: extras.acao ?? null,
    bloqueio: extras.bloqueio ?? null,
    texto: extras.texto ?? null,
  }
}

function alterado(qtdSistemaFinal: number, caso: number | null): ItemClassificado {
  return resultado('ALTERADO', caso, qtdSistemaFinal, null, { texto: TEXTO_ALTERADO })
}

function bloqueado(qtdSistemaFinal: number, divergencia: number, localId: string) {
  return resultado('PENDENCIA', 15, qtdSistemaFinal, divergencia, {
    bloqueio: { localId },
    texto: 'O local de destino está inativo: reative ou reconte em outro local',
  })
}

function classificarUnidade(
  item: ItemParaClassificar & { unidadeId: string },
  atual: EstadoAtual,
  contexto: ContextoClassificacao,
): ItemClassificado {
  if (atual.rastreio !== 'UNITARIO') return alterado(0, null)
  const final = emEstoque(atual.status) ? 1 : 0
  if (contexto.alterado) return alterado(final, 1)
  const divergencia = item.qtdContada - final

  if (item.qtdContada === 0) {
    if (item.origem === 'ENCONTRADO') return resultado('OK', null, final, 0)
    if (emEstoque(atual.status) && noEscopo(atual.localId, contexto)) {
      return resultado('FALTA', 4, final, divergencia, {
        acao: { tipo: 'FALTA_UNIDADE', unidadeId: item.unidadeId },
      })
    }
    return alterado(final, null)
  }

  const destino = item.localContadoId
  if (destino === null) {
    return resultado('PENDENCIA', null, final, null, {
      texto: 'Leitura sem local: leia de novo',
    })
  }
  const destinoAtivo = !contexto.locaisInativos.has(destino)

  if (atual.status === 'EXTRAVIADA') {
    if (!destinoAtivo) return bloqueado(final, divergencia, destino)
    return resultado('SOBRA', 5, final, divergencia, {
      acao: { tipo: 'SOBRA_UNIDADE', unidadeId: item.unidadeId, localParaId: destino },
    })
  }

  if (emEstoque(atual.status)) {
    if (atual.localId === destino) {
      return resultado('OK', item.origem === 'ESPERADO' ? 2 : null, final, divergencia)
    }
    const foraDoEscopo = !noEscopo(atual.localId, contexto)
    if (item.origem !== 'ESPERADO' && !foraDoEscopo) {
      return resultado('PENDENCIA', null, final, divergencia, {
        texto:
          'Entrou no escopo depois da abertura e está em outro local: transfira pela Movimentação',
      })
    }
    if (!destinoAtivo) return bloqueado(final, divergencia, destino)
    return resultado('LOCAL', foraDoEscopo ? 6 : 3, final, divergencia, {
      acao: { tipo: 'TRANSFERENCIA', unidadeId: item.unidadeId, localParaId: destino },
    })
  }

  if (atual.status === 'BAIXADA') {
    return resultado('PENDENCIA', null, final, divergencia, {
      texto: 'Peça baixada no sistema: corrija com nova entrada de acervo',
    })
  }

  return resultado('PENDENCIA', 7, final, divergencia, {
    texto: `Está como ${ROTULO_STATUS[atual.status]} no sistema: registre o retorno pela Movimentação`,
  })
}

function classificarBalde(
  item: ItemParaClassificar,
  atual: EstadoAtual,
  contexto: ContextoClassificacao,
): ItemClassificado {
  if (atual.rastreio !== 'QUANTIDADE') return alterado(0, null)
  const final = atual.qtd
  if (contexto.alterado) return alterado(final, 1)
  const local = item.localId
  if (local === null) {
    // fora da tabela: todo balde tem local (CHECK contagem_item_balde_local)
    return resultado('PENDENCIA', null, final, null, { texto: 'Balde sem local: conte de novo' })
  }
  const divergencia = item.qtdContada - final
  if (divergencia === 0) return resultado('OK', 11, final, 0)
  const base = { varianteId: item.varianteId, condicao: item.condicao, localId: local }
  if (divergencia < 0) {
    return resultado('FALTA', 12, final, divergencia, {
      acao: { tipo: 'FALTA_SALDO', ...base, qtd: -divergencia },
    })
  }
  if (contexto.locaisInativos.has(local)) return bloqueado(final, divergencia, local)
  return resultado('SOBRA', 13, final, divergencia, {
    acao: { tipo: 'SOBRA_SALDO', ...base, qtd: divergencia },
  })
}

/**
 * Classifica um item contra o estado atual (tabela do §2.4). É total: qualquer combinação fora da
 * tabela devolve `ALTERADO` ou `PENDENCIA`, sem ação. Só os casos 3, 4, 5, 6, 12 e 13 geram ação.
 */
export function classificarItem(
  item: ItemParaClassificar,
  atual: EstadoAtual,
  contexto: ContextoClassificacao,
): ItemClassificado {
  const { unidadeId } = item
  if (unidadeId !== null) return classificarUnidade({ ...item, unidadeId }, atual, contexto)
  return classificarBalde(item, atual, contexto)
}

/**
 * Item ainda não contado (unidade esperada não lida, balde sem número), que só existe com a
 * contagem aberta: o encerramento grava o zero. Não tem situação (fica fora do resumo e do filtro)
 * enquanto nada mexeu nele; se já houve movimento depois da marca, é `ALTERADO`, porque o retrato
 * dele já não vale e a contagem precisa recontá-lo.
 */
export function classificarNaoContado(
  atual: EstadoAtual,
  contexto: Pick<ContextoClassificacao, 'alterado'>,
): ItemClassificado | null {
  return contexto.alterado ? alterado(qtdSistemaAtual(atual), 1) : null
}

// Ajuste (§2.5)

/** Peça por quantidade que apareceu na contagem (mesmo formato do comando do motor). */
export interface SobraDeSaldoAjuste {
  varianteId: string
  condicao: Condicao
  localParaId: string
  qtd: number
}

/** Unidade extraviada que reapareceu (mesmo formato do comando do motor). */
export interface SobraDeUnidadeAjuste {
  unidadeId: string
  localParaId: string
}

export interface AjusteDeInventario {
  faltas: { unidades: string[]; saldos: AlvoSaldo[] }
  sobras: { unidades: SobraDeUnidadeAjuste[]; saldos: SobraDeSaldoAjuste[] }
}

export interface PlanoDeAjuste {
  /** Nulo quando não há falta nem sobra. */
  ajuste: AjusteDeInventario | null
  /** Uma transferência por local de destino, na ordem em que aparecem. */
  transferencias: { localParaId: string; unidades: string[] }[]
}

/** Junta as ações dos itens no comando `AJUSTE_INVENTARIO` e nas transferências. */
export function montarAjuste(
  classificados: readonly Pick<ItemClassificado, 'acao'>[],
): PlanoDeAjuste {
  const ajuste: AjusteDeInventario = {
    faltas: { unidades: [], saldos: [] },
    sobras: { unidades: [], saldos: [] },
  }
  const porDestino = new Map<string, string[]>()
  for (const { acao } of classificados) {
    if (acao === null) continue
    switch (acao.tipo) {
      case 'FALTA_UNIDADE':
        ajuste.faltas.unidades.push(acao.unidadeId)
        break
      case 'SOBRA_UNIDADE':
        ajuste.sobras.unidades.push({ unidadeId: acao.unidadeId, localParaId: acao.localParaId })
        break
      case 'FALTA_SALDO':
        ajuste.faltas.saldos.push({
          varianteId: acao.varianteId,
          condicao: acao.condicao,
          statusDe: 'DISPONIVEL',
          localDeId: acao.localId,
          qtd: acao.qtd,
        })
        break
      case 'SOBRA_SALDO':
        ajuste.sobras.saldos.push({
          varianteId: acao.varianteId,
          condicao: acao.condicao,
          localParaId: acao.localId,
          qtd: acao.qtd,
        })
        break
      case 'TRANSFERENCIA': {
        const lista = porDestino.get(acao.localParaId)
        if (lista) lista.push(acao.unidadeId)
        else porDestino.set(acao.localParaId, [acao.unidadeId])
        break
      }
    }
  }
  const vazio =
    ajuste.faltas.unidades.length === 0 &&
    ajuste.faltas.saldos.length === 0 &&
    ajuste.sobras.unidades.length === 0 &&
    ajuste.sobras.saldos.length === 0
  return {
    ajuste: vazio ? null : ajuste,
    transferencias: [...porDestino].map(([localParaId, unidades]) => ({ localParaId, unidades })),
  }
}
