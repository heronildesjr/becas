import {
  MAX_UNIDADES_POR_OPERACAO,
  ROTULO_CONDICAO,
  ROTULO_STATUS,
  calcularTransicao,
  condicaoSchema,
  statusUnidadeSchema,
  type EstadoPeca,
  type ParametrosMovimento,
  type TipoMovimentoManual,
  type UnidadeResumo,
} from '@becas/shared'
import type { MovimentoFormInput } from './formulario-movimento'
import { pluralizar } from './rotulos'

export const MAX_LEITURAS = MAX_UNIDADES_POR_OPERACAO

export type ResultadoDaAdicao =
  | { tipo: 'adicionada'; itens: readonly UnidadeResumo[] }
  | { tipo: 'repetida'; id: string }
  | { tipo: 'cheia' }

/** Acrescenta a unidade ao fim da lista (a tela mostra a mais nova no topo). Repetida não duplica. */
export function adicionarUnidade(
  itens: readonly UnidadeResumo[],
  unidade: UnidadeResumo,
): ResultadoDaAdicao {
  const existente = itens.find((i) => i.id === unidade.id)
  if (existente) return { tipo: 'repetida', id: existente.id }
  if (itens.length >= MAX_LEITURAS) return { tipo: 'cheia' }
  return { tipo: 'adicionada', itens: [...itens, unidade] }
}

export function removerUnidade(itens: readonly UnidadeResumo[], id: string): UnidadeResumo[] {
  return itens.filter((i) => i.id !== id)
}

function estadoDaUnidade(u: UnidadeResumo): EstadoPeca {
  return { condicao: u.condicao, status: u.status, localId: u.local?.id ?? null }
}

/** Campos do formulário (texto) como parâmetros do shared; vazio vira "não informado". */
export function parametrosDaLeitura(campos: MovimentoFormInput): ParametrosMovimento {
  const destino = statusUnidadeSchema.safeParse(campos.destino)
  const condicao = condicaoSchema.safeParse(campos.condicaoPara)
  return {
    destino: destino.success ? destino.data : undefined,
    condicaoPara: condicao.success ? condicao.data : undefined,
    localParaId: campos.localParaId === '' ? undefined : campos.localParaId,
  }
}

export interface LinhaAvaliada {
  unidade: UnidadeResumo
  /** Por que a peça não aceita a operação; `null` quando aceita (ou quando falta preencher um campo). */
  problema: string | null
  /** Como a peça fica, em palavras ("Em uso, Usada"); `null` sem previsão. */
  previsto: string | null
}

function descreverPrevisto(de: EstadoPeca, para: EstadoPeca): string {
  const partes = [ROTULO_STATUS[para.status]]
  if (para.condicao !== de.condicao) partes.push(ROTULO_CONDICAO[para.condicao])
  return partes.join(', ')
}

/**
 * Avalia uma peça diante da operação e dos campos preenchidos, com as mesmas regras da API
 * (`calcularTransicao`). Campo que ainda não foi preenchido não é problema da peça. A validade é
 * derivada: trocar a operação ou um campo reavalia a lista inteira.
 */
export function avaliarLinha(
  unidade: UnidadeResumo,
  tipo: TipoMovimentoManual,
  campos: MovimentoFormInput,
): LinhaAvaliada {
  const de = estadoDaUnidade(unidade)
  // A API aceita a mesma condição ("condição mantida") em qualquer peça unitária; a tela só oferece
  // isso a quem espera reavaliação, como o diálogo da ficha.
  if (
    tipo === 'MUDANCA_CONDICAO' &&
    campos.condicaoPara === unidade.condicao &&
    !unidade.reavaliacao.pendente
  ) {
    return { unidade, problema: 'A condição escolhida é a mesma da peça.', previsto: null }
  }
  const r = calcularTransicao(tipo, de, parametrosDaLeitura(campos), 'UNITARIO')
  if (r.ok) return { unidade, problema: null, previsto: descreverPrevisto(de, r.para) }
  if (r.faltando) return { unidade, problema: null, previsto: null }
  return { unidade, problema: r.mensagem, previsto: null }
}

export function avaliarLinhas(
  unidades: readonly UnidadeResumo[],
  tipo: TipoMovimentoManual,
  campos: MovimentoFormInput,
): LinhaAvaliada[] {
  return unidades.map((u) => avaliarLinha(u, tipo, campos))
}

/** Erros do servidor por id da unidade: `unidades.N` aponta para a N-ésima do corpo enviado. */
export function errosPorUnidade(
  idsDoCorpo: readonly string[],
  erros: readonly { indice: number; mensagem: string }[],
): Record<string, string> {
  const mapa: Record<string, string> = {}
  for (const { indice, mensagem } of erros) {
    const id = idsDoCorpo[indice]
    if (id !== undefined) mapa[id] ??= mensagem
  }
  return mapa
}

export interface ResumoDaLista {
  total: number
  comProblema: number
  /** Dá para enviar: há peça e nenhuma com problema. */
  podeAplicar: boolean
  /** "12 peças lidas, 1 com problema". */
  texto: string
}

export function resumirLeituras(
  linhas: readonly LinhaAvaliada[],
  errosDoServidor: Readonly<Record<string, string>> = {},
): ResumoDaLista {
  const total = linhas.length
  const comProblema = linhas.filter(
    (l) => l.problema !== null || errosDoServidor[l.unidade.id] !== undefined,
  ).length
  if (total === 0) {
    return { total, comProblema, podeAplicar: false, texto: 'Nenhuma peça lida' }
  }
  const lidas = `${pluralizar(total, 'peça lida', 'peças lidas')}`
  const texto =
    comProblema === 0
      ? lidas
      : `${lidas}, ${comProblema} com ${comProblema === 1 ? 'problema' : 'problemas'}`
  return { total, comProblema, podeAplicar: comProblema === 0, texto }
}

export interface EstadoDoEnvio {
  semOperacao: boolean
  resumo: Pick<ResumoDaLista, 'total' | 'comProblema'>
  lendo: boolean
  fotosEmAndamento: boolean
}

/** Por que "Aplicar" está desabilitado, na ordem em que se resolve; `null` quando está liberado. */
export function motivoDoBloqueio(e: EstadoDoEnvio): string | null {
  if (e.semOperacao) return 'Escolha a operação.'
  if (e.resumo.total === 0) return 'Leia ao menos uma peça.'
  if (e.resumo.comProblema > 0)
    return `Remova ${pluralizar(e.resumo.comProblema, 'peça com problema', 'peças com problema')}.`
  if (e.lendo) return 'Esperando a leitura terminar.'
  if (e.fotosEmAndamento) return 'Esperando a foto subir.'
  return null
}

/** Texto do botão: "Aplicar a 12 peças". */
export function textoDoBotaoAplicar(total: number): string {
  return total === 0 ? 'Aplicar' : `Aplicar a ${pluralizar(total, 'peça', 'peças')}`
}

export type EventoDeLeitura =
  | { tipo: 'adicionada'; unidade: UnidadeResumo; total: number }
  | { tipo: 'repetida'; codigo: string; total: number }
  | { tipo: 'desconhecida'; codigo: string; total: number }
  | { tipo: 'invalida'; motivo: string; total: number }
  | { tipo: 'cheia'; total: number }
  | { tipo: 'falha'; codigo: string; total: number }

/**
 * Frase da região viva. Leituras que não entram repetem a mesma frase; o número da leitura no fim
 * muda o texto e faz o leitor de tela anunciar de novo.
 */
export function anunciarLeitura(evento: EventoDeLeitura, numeroDaLeitura: number): string {
  const total = pluralizar(evento.total, 'peça lida', 'peças lidas')
  const marca = `Leitura ${numeroDaLeitura}`
  switch (evento.tipo) {
    case 'adicionada':
      return `${evento.unidade.codigo} adicionada, ${evento.unidade.variante.rotulo}. ${total}.`
    case 'repetida':
      return `${marca}: ${evento.codigo} já está na lista. ${total}.`
    case 'desconhecida':
      return `${marca}: código ${evento.codigo} não encontrado. ${total}.`
    case 'invalida':
      return `${marca}: ${evento.motivo} ${total}.`
    case 'cheia':
      return `${marca}: a lista chegou ao limite de ${MAX_LEITURAS} peças. Aplique a operação antes de ler mais. ${total}.`
    case 'falha':
      return `${marca}: não foi possível buscar ${evento.codigo}. Tente de novo. ${total}.`
  }
}

/** Estado atual da peça em uma linha ("Disponível, Usada"). */
export function estadoAtualEmTexto(u: Pick<UnidadeResumo, 'status' | 'condicao'>): string {
  return `${ROTULO_STATUS[u.status]}, ${ROTULO_CONDICAO[u.condicao]}`
}
