import { CONDICOES, ROTULO_CONDICAO, type Condicao } from '../catalogo/enums'
import { chaveTexto, normalizarEspacos } from '../comum/texto'
import { MAX_QTD_SALDO_POR_ITEM } from './lote.schemas'

export const COLUNAS_OBRIGATORIAS = ['tipo', 'modelo', 'tamanho', 'cor'] as const
export const COLUNAS_OPCIONAIS = ['condicao', 'quantidade', 'codigo', 'local', 'custo'] as const
export const COLUNAS_CSV = [...COLUNAS_OBRIGATORIAS, ...COLUNAS_OPCIONAIS] as const
export type ColunaCsv = (typeof COLUNAS_CSV)[number]

/** Nomes alternativos de coluna, pela chave do texto (sem acento, sem caixa). */
export const APELIDOS_COLUNA: Readonly<Record<string, ColunaCsv>> = {
  qtd: 'quantidade',
  'custo unitario': 'custo',
  'tipo de peca': 'tipo',
}

export const MAX_LINHAS_CSV = 2000
export const MAX_BYTES_CSV = 1_000_000

export const MODELO_CSV = [
  'tipo;modelo;tamanho;cor;condicao;quantidade;codigo;local;custo',
  'Beca;Beca tradicional de cetim;M;Preto;Usada;1;AC-0500;Sala do acervo > Arara A;',
  'Beca;Beca tradicional de cetim;G;Preto;Seminova;3;;Sala do acervo > Arara A;85,00',
  'Capelo;Capelo tradicional;58;Preto;Usada;40;;Sala do acervo > Prateleira 1 > Caixa 2;12,50',
  '',
].join('\n')

export type SeparadorCsv = ';' | ',' | '\t'

/** O separador que mais aparece fora de aspas na primeira linha; empate ou nenhum vale `;`. */
export function detectarSeparador(primeiraLinha: string): SeparadorCsv {
  const contagem: Record<SeparadorCsv, number> = { ';': 0, '\t': 0, ',': 0 }
  let entreAspas = false
  for (const caractere of primeiraLinha) {
    if (caractere === '"') entreAspas = !entreAspas
    else if (!entreAspas && (caractere === ';' || caractere === '\t' || caractere === ',')) {
      contagem[caractere] += 1
    }
  }
  let melhor: SeparadorCsv = ';'
  for (const candidato of [';', '\t', ','] as const) {
    if (contagem[candidato] > contagem[melhor]) melhor = candidato
  }
  return melhor
}

export interface CabecalhoCsv {
  colunas: Partial<Record<ColunaCsv, number>>
  /** Cabeçalhos que não são nenhuma coluna conhecida, como foram escritos. */
  desconhecidas: string[]
  /** Colunas que aparecem mais de uma vez (vale a primeira). */
  repetidas: ColunaCsv[]
  /** Colunas obrigatórias que não vieram. */
  faltando: ColunaCsv[]
}

function colunaDoTexto(texto: string): ColunaCsv | undefined {
  const chave = chaveTexto(texto)
  const direta = COLUNAS_CSV.find((coluna) => coluna === chave)
  return direta ?? APELIDOS_COLUNA[chave]
}

export function interpretarCabecalho(celulas: readonly string[]): CabecalhoCsv {
  const colunas: Partial<Record<ColunaCsv, number>> = {}
  const desconhecidas: string[] = []
  const repetidas: ColunaCsv[] = []
  celulas.forEach((celula, indice) => {
    const texto = normalizarEspacos(celula)
    if (texto === '') return
    const coluna = colunaDoTexto(texto)
    if (coluna === undefined) {
      desconhecidas.push(texto)
    } else if (colunas[coluna] !== undefined) {
      if (!repetidas.includes(coluna)) repetidas.push(coluna)
    } else {
      colunas[coluna] = indice
    }
  })
  const faltando = COLUNAS_OBRIGATORIAS.filter((coluna) => colunas[coluna] === undefined)
  return { colunas, desconhecidas, repetidas, faltando }
}

/** Pelo rótulo ("Seminova", "Inservível") ou pelo nome do enum ("SEMINOVA"), sem acento nem caixa. */
export function interpretarCondicao(texto: string): Condicao | undefined {
  const chave = chaveTexto(texto)
  if (chave === '') return undefined
  return CONDICOES.find(
    (condicao) =>
      chaveTexto(ROTULO_CONDICAO[condicao]) === chave || condicao.toLowerCase() === chave,
  )
}

/** Vazio vale 1; inteiro de 1 a 5000; qualquer outra coisa devolve undefined. */
export function interpretarQuantidade(texto: string): number | undefined {
  const limpo = texto.trim()
  if (limpo === '') return 1
  if (!/^\d+$/.test(limpo)) return undefined
  const valor = Number(limpo)
  return valor >= 1 && valor <= MAX_QTD_SALDO_POR_ITEM ? valor : undefined
}

/** "Sala do acervo > Arara A" vira ["Sala do acervo", "Arara A"]. */
export function separarCaminhoLocal(texto: string): string[] {
  return texto
    .split('>')
    .map(normalizarEspacos)
    .filter((parte) => parte !== '')
}

/**
 * Tira o BOM, troca CRLF e CR por LF e apara o fim. É sobre este texto que o hash do arquivo é
 * calculado: o mesmo arquivo salvo por programas diferentes tem o mesmo hash.
 */
export function normalizarCsv(texto: string): string {
  return texto
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .trimEnd()
}
