import {
  ROTULO_CONDICAO,
  ROTULO_STATUS,
  ROTULO_TIPO_MOVIMENTO,
  type Movimento,
} from '@becas/shared'
import { formatarData } from '@/lib/formato'

export interface Mudanca {
  campo: 'Status' | 'Condição' | 'Local'
  /** Valor de antes; `null` quando o movimento é a entrada (não havia antes). */
  de: string | null
  para: string
}

const FORA_DO_ALMOXARIFADO = 'Fora do almoxarifado'

/** Mudança de condição para a mesma condição: a reavaliação que tira a peça da fila sem mudar nada. */
export function ehCondicaoMantida(
  m: Pick<Movimento, 'tipo' | 'condicaoDe' | 'condicaoPara'>,
): boolean {
  return m.tipo === 'MUDANCA_CONDICAO' && m.condicaoDe !== null && m.condicaoDe === m.condicaoPara
}

const PREFIXO_CONTAGEM = 'contagem:'

/** Id da contagem de inventário que gerou o movimento (`origemRef = contagem:<id>`), ou nulo. */
export function contagemDaOrigem(origemRef: string | null): string | null {
  if (!origemRef?.startsWith(PREFIXO_CONTAGEM)) return null
  const id = origemRef.slice(PREFIXO_CONTAGEM.length).trim()
  return id === '' ? null : id
}

export function tituloDoMovimento(
  m: Pick<Movimento, 'tipo' | 'condicaoDe' | 'condicaoPara'>,
): string {
  return ehCondicaoMantida(m) ? 'Condição mantida' : ROTULO_TIPO_MOVIMENTO[m.tipo]
}

/**
 * Só o que mudou: status, condição e local. Na entrada (sem estado de antes) mostra com onde e
 * como a peça entrou. Um movimento que não mexe em nada visível devolve lista vazia.
 */
export function mudancasDoMovimento(m: Movimento): Mudanca[] {
  const entrada = m.statusDe === null
  const mudancas: Mudanca[] = []
  if (entrada || m.statusDe !== m.statusPara) {
    mudancas.push({
      campo: 'Status',
      de: m.statusDe === null ? null : ROTULO_STATUS[m.statusDe],
      para: ROTULO_STATUS[m.statusPara],
    })
  }
  if (entrada || (m.condicaoDe !== null && m.condicaoDe !== m.condicaoPara)) {
    mudancas.push({
      campo: 'Condição',
      de: m.condicaoDe === null ? null : ROTULO_CONDICAO[m.condicaoDe],
      para: ROTULO_CONDICAO[m.condicaoPara],
    })
  }
  const idDe = m.localDe?.id ?? null
  const idPara = m.localPara?.id ?? null
  if (idDe !== idPara) {
    mudancas.push({
      campo: 'Local',
      de: entrada ? null : m.localDe ? m.localDe.caminho : FORA_DO_ALMOXARIFADO,
      para: m.localPara ? m.localPara.caminho : FORA_DO_ALMOXARIFADO,
    })
  }
  return mudancas
}

/** Texto alternativo da foto: "Foto da mudança de condição de B0000018, 12/01/2027". */
export function textoAlternativoDaFoto(m: Pick<Movimento, 'tipo' | 'em' | 'unidade'>): string {
  const quem = m.unidade?.codigo ?? 'uma peça'
  return `Foto da ${ROTULO_TIPO_MOVIMENTO[m.tipo].toLowerCase()} de ${quem}, ${formatarData(m.em)}`
}

/** Legenda do visualizador: tipo do movimento, data e quem fez. */
export function legendaDaFoto(m: Pick<Movimento, 'tipo' | 'em' | 'usuario'>): string {
  return `${ROTULO_TIPO_MOVIMENTO[m.tipo]}, ${formatarData(m.em)}, por ${m.usuario.nome}`
}

export interface FotoDoLivro {
  id: string
  url: string
  alt: string
  legenda: string
  /** O movimento de onde a foto veio (para achar o índice no visualizador). */
  movimentoId: string
}

/** Todas as fotos dos movimentos, na ordem da linha do tempo (mais nova primeiro). */
export function fotosDoLivro(movimentos: readonly Movimento[]): FotoDoLivro[] {
  return movimentos.flatMap((m) =>
    m.fotos.map((foto) => ({
      id: foto.id,
      url: foto.url,
      alt: textoAlternativoDaFoto(m),
      legenda: legendaDaFoto(m),
      movimentoId: m.id,
    })),
  )
}

/** Índice da foto no visualizador; -1 se não está na lista. */
export function indiceDaFoto(fotos: readonly FotoDoLivro[], fotoId: string): number {
  return fotos.findIndex((f) => f.id === fotoId)
}
