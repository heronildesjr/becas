import { ROTULO_SITUACAO_ITEM, type SituacaoItem } from '@becas/shared'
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

/** Frase da região viva para cada leitura. Na cega, nada sobre o que o sistema esperava. */
export function anunciarLeituraDaContagem(leitura: LeituraDaSessao, numero: number): string {
  // o número muda a cada leitura: a mesma frase seguida ainda é anunciada
  const ordem = `Leitura ${numero}.`
  if (leitura.tipo === 'recusada') return `${ordem} ${leitura.codigo} recusada: ${leitura.mensagem}`
  if (leitura.tipo === 'desfeita') return `${ordem} ${leitura.codigo} desfeita.`
  const situacao =
    leitura.situacao === undefined ? '' : ` ${ROTULO_SITUACAO_ITEM[leitura.situacao]}.`
  return `${ordem} ${leitura.codigo} registrada.${situacao}`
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
