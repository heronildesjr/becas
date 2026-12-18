import {
  MAX_MESES_PAINEL,
  MIN_MESES_PAINEL,
  formatarCentavos,
  type BlocoPainel,
} from '@becas/shared'

/** `YYYY-MM-DD` em `dd/mm/aaaa`, sem passar por `Date` (que mudaria o dia pelo fuso). */
export function formatarDia(dia: string): string {
  const [ano, mes, d] = dia.split('-')
  return ano && mes && d ? `${d}/${mes}/${ano}` : dia
}

/** Período escrito do bloco; nulo é o estado de agora. */
export function textoDoPeriodo(periodo: { de: string; ate: string } | null): string {
  return periodo === null
    ? 'Situação de agora'
    : `De ${formatarDia(periodo.de)} a ${formatarDia(periodo.ate)}`
}

/** Pontos percentuais com uma casa: 97,5%. */
/** Idade do lote no envelhecimento; o lote deste mês não é "0 meses" (F3-PAINEL-10). */
export function textoDaIdade(meses: number): string {
  if (meses < 1) return 'Menos de 1 mês'
  return meses === 1 ? '1 mês' : `${meses} meses`
}

export function formatarPercentual(valor: number): string {
  const arredondado = Math.round(valor * 10) / 10
  return `${arredondado.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`
}

export const OPCOES_MESES = [1, 3, 6, 12, 24, 36] as const

/** Opções do seletor de período; um valor fora da lista (vindo da URL) entra também. */
export function opcoesDeMeses(atual: number): { value: string; label: string }[] {
  const valores = OPCOES_MESES.some((m) => m === atual)
    ? [...OPCOES_MESES]
    : [...OPCOES_MESES, atual].sort((a, b) => a - b)
  return valores.map((m) => ({
    value: String(m),
    label: m === 1 ? 'Último mês' : `Últimos ${m} meses`,
  }))
}

/** Meses lidos da URL: inteiro de 1 a 36, senão o padrão do bloco. */
export function mesesDaUrl(valor: string | null, padrao: number): number {
  if (valor === null || !/^\d+$/.test(valor)) return padrao
  const meses = Number(valor)
  return meses >= MIN_MESES_PAINEL && meses <= MAX_MESES_PAINEL ? meses : padrao
}

/** Parâmetro da URL de cada bloco que aceita meses. */
export const PARAMETRO_MESES = {
  paradas: 'mesesParadas',
  acuracidade: 'mesesAcuracidade',
  perdas: 'mesesPerdas',
} as const satisfies Partial<Record<BlocoPainel, string>>

export const MAX_LINHAS_NA_TELA = 50

/** Corta listas longas na tela; o CSV leva todas. */
export function primeirasLinhas<T>(linhas: readonly T[]): {
  visiveis: readonly T[]
  aviso: string | null
} {
  if (linhas.length <= MAX_LINHAS_NA_TELA) return { visiveis: linhas, aviso: null }
  return {
    visiveis: linhas.slice(0, MAX_LINHAS_NA_TELA),
    aviso: `Mostrando ${MAX_LINHAS_NA_TELA} de ${linhas.length}. O CSV traz todas.`,
  }
}

/**
 * Valor de uma linha do acervo: "sem custo" quando nenhuma peça tem custo conhecido, e o número
 * de peças sem custo ao lado quando é parte delas. Zero e desconhecido não são a mesma coisa
 * (F3-PAINEL-02).
 */
export function textoDoValorDaLinha(linha: {
  pecas: number
  centavos: number
  pecasSemCusto: number
}): string {
  if (linha.pecasSemCusto >= linha.pecas) return 'sem custo'
  const valor = formatarCentavos(linha.centavos)
  return linha.pecasSemCusto > 0 ? `${valor} (${linha.pecasSemCusto} sem custo)` : valor
}

/** Legenda do cartão "Valor do acervo": as peças e as que ficaram fora da soma. */
export function legendaDoValorDoAcervo(pecas: number, pecasSemCusto: number | undefined): string {
  const base = `${pecas} ${pecas === 1 ? 'peça' : 'peças'} no acervo, pelo custo de entrada`
  if (!pecasSemCusto) return base
  return `${base}; ${pecasSemCusto} sem custo conhecido ${pecasSemCusto === 1 ? 'fica' : 'ficam'} fora`
}
