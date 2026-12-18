import type { SituacaoItem } from '@becas/shared'
import { ErroApi } from '@/lib/http-error'

/** Uma leitura desta sessão, a mais nova primeiro na tela. */
export interface LeituraDaSessao {
  /** Chave da linha (o mesmo código pode ser lido de novo). */
  chave: number
  codigo: string
  tipo: 'registrada' | 'recusada' | 'desfeita'
  /** Na recusada, o motivo; na registrada, vazio. */
  mensagem: string
  unidadeId: string | null
  /** Só na contagem não cega: a classificação na hora. */
  situacao?: SituacaoItem
  localCaminho: string
}

export const MAX_LEITURAS_NA_TELA = 50

/** O erro diz respeito a um código lido (vale continuar a fila) ou à contagem inteira? */
export function erroDoCodigo(erro: unknown): boolean {
  return erro instanceof ErroApi && erro.details.some((d) => d.path.startsWith('codigos.'))
}

/** Motivo da recusa em texto, sem repetir o código que a tela já mostra ao lado. */
export function motivoDaRecusa(erro: unknown, codigo: string): string {
  if (!(erro instanceof ErroApi)) return 'Não foi possível registrar. Leia de novo.'
  if (erro.status === 0) return 'Sem conexão com o servidor. Leia de novo.'
  const detalhe = erro.details.find((d) => d.path.startsWith('codigos.'))?.message ?? erro.message
  const prefixo = `${codigo}: `
  return detalhe.startsWith(prefixo) ? detalhe.slice(prefixo.length) : detalhe
}

/**
 * O que a leitura de uma peça com etiqueta quer dizer, na contagem não cega, em versão curta do
 * texto do grupo de divergência (F3-INVENTARIO-18).
 */
export const SITUACAO_NA_LEITURA: Record<SituacaoItem, string> = {
  OK: 'Confere',
  LOCAL: 'Em outro local: vira transferência',
  SOBRA: 'Estava extraviada: volta na aprovação',
  FALTA: 'Falta',
  ALTERADO: 'Mudou durante a contagem: recontar',
  PENDENCIA: 'Pendência: veja as divergências',
}

/**
 * Frase da região viva para cada leitura. Na cega, nada sobre o que o sistema esperava. Sem número
 * de ordem: ele contava também as recusadas e brigava com o total de peças lidas
 * (F3-INVENTARIO-07). A tela garante que a mesma frase seguida ainda é anunciada.
 */
export function anunciarLeituraDaContagem(leitura: LeituraDaSessao): string {
  if (leitura.tipo === 'recusada') return `${leitura.codigo} recusada: ${leitura.mensagem}`
  if (leitura.tipo === 'desfeita') return `${leitura.codigo} desfeita.`
  const situacao =
    leitura.situacao === undefined ? '' : ` ${SITUACAO_NA_LEITURA[leitura.situacao]}.`
  return `${leitura.codigo} registrada.${situacao}`
}

/** A mesma frase seguida não é anunciada de novo: alterna um espaço invisível no fim. */
export function fraseNova(anterior: string, proxima: string): string {
  return anterior === proxima ? `${proxima}\u00a0` : proxima
}

/** Acrescenta no topo e corta no limite da tela. */
export function acrescentarLeitura(
  lista: readonly LeituraDaSessao[],
  nova: LeituraDaSessao,
): LeituraDaSessao[] {
  return [nova, ...lista].slice(0, MAX_LEITURAS_NA_TELA)
}

/** Marca a leitura como desfeita (a linha fica, para o histórico da sessão). */
export function marcarDesfeita(
  lista: readonly LeituraDaSessao[],
  unidadeId: string,
): LeituraDaSessao[] {
  return lista.map((l) =>
    l.unidadeId === unidadeId && l.tipo === 'registrada' ? { ...l, tipo: 'desfeita' } : l,
  )
}
