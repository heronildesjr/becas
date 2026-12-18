import { FUSO } from './constantes'

/**
 * Geração de CSV para abrir direto no Excel e no LibreOffice em pt-BR (D-100): BOM UTF-8,
 * separador `;`, quebra de linha CRLF, vírgula decimal e data `dd/mm/aaaa`. A mesma função serve
 * ao servidor (unidades, saldos, relatório da contagem) e ao navegador (blocos do painel).
 */

export const TIPOS_COLUNA_CSV = ['texto', 'inteiro', 'centavos', 'data', 'percentual'] as const
export type TipoColunaCsv = (typeof TIPOS_COLUNA_CSV)[number]

export interface ColunaExportacaoCsv {
  titulo: string
  tipo: TipoColunaCsv
}

/** Valor de uma célula. Nulo e indefinido viram célula vazia. */
export type CelulaCsv = string | number | Date | null | undefined

export const BOM_CSV = '﻿'
export const SEPARADOR_EXPORTACAO_CSV = ';'
export const QUEBRA_LINHA_CSV = '\r\n'

/** Início de célula que o Excel interpreta como fórmula (injeção por CSV). */
const INICIO_DE_FORMULA = /^[=+\-@\t\r]/

/** Texto que começa como fórmula ganha `'` na frente. Só para células de texto. */
export function protegerFormula(texto: string): string {
  return INICIO_DE_FORMULA.test(texto) ? `'${texto}` : texto
}

/** Aspas duplas quando a célula tem `;`, `"`, CR ou LF; aspas internas dobradas. */
export function aspasSeNecessario(texto: string): string {
  return /[;"\r\n]/.test(texto) ? `"${texto.replaceAll('"', '""')}"` : texto
}

/** Inteiro cru, com sinal: `-2`. Valor com fração é arredondado. */
export function formatarInteiroCsv(valor: number): string {
  return String(Math.round(valor))
}

/** Centavos com vírgula e sem separador de milhar: `123450` vira `1234,50`; `-50` vira `-0,50`. */
export function formatarCentavosCsv(valor: number): string {
  const inteiro = Math.round(valor)
  const sinal = inteiro < 0 ? '-' : ''
  const absoluto = Math.abs(inteiro)
  const reais = Math.trunc(absoluto / 100)
  const centavos = String(absoluto % 100).padStart(2, '0')
  return `${sinal}${reais},${centavos}`
}

/**
 * Percentual com vírgula e uma casa. A entrada já está em pontos percentuais (`97.5` vira `97,5`);
 * quem tem uma fração (0,975) multiplica por 100 antes.
 */
export function formatarPercentualCsv(valor: number): string {
  const arredondado = Math.round(valor * 10) / 10
  const texto = (Object.is(arredondado, -0) ? 0 : arredondado).toFixed(1)
  return texto.replace('.', ',')
}

function dataNoFuso(data: Date): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: FUSO,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(data)
  const valor = (tipo: string): string => partes.find((p) => p.type === tipo)?.value ?? ''
  return `${valor('year')}-${valor('month')}-${valor('day')}`
}

/**
 * `dd/mm/aaaa`. Aceita `YYYY-MM-DD` (usado como está), data e hora em ISO ou `Date` (convertidos
 * para o dia no fuso do negócio). Texto que não é data devolve `undefined`.
 */
export function formatarDataCsv(valor: string | Date): string | undefined {
  let iso: string
  if (valor instanceof Date) {
    if (Number.isNaN(valor.getTime())) return undefined
    iso = dataNoFuso(valor)
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    iso = valor
  } else {
    const data = new Date(valor)
    if (!/^\d{4}-\d{2}-\d{2}T/.test(valor) || Number.isNaN(data.getTime())) return undefined
    iso = dataNoFuso(data)
  }
  const [ano, mes, dia] = iso.split('-')
  return `${dia}/${mes}/${ano}`
}

function celulaDeTexto(valor: string): string {
  return aspasSeNecessario(protegerFormula(valor))
}

/**
 * Uma célula formatada. Números nunca levam apóstrofo (o `-2` da divergência continua número no
 * Excel); valor que não combina com o tipo da coluna sai como texto, protegido.
 */
export function formatarCelulaCsv(valor: CelulaCsv, tipo: TipoColunaCsv): string {
  if (valor === null || valor === undefined) return ''
  if (tipo === 'data') {
    if (typeof valor === 'number') return celulaDeTexto(String(valor))
    const data = formatarDataCsv(valor)
    return data ?? celulaDeTexto(String(valor))
  }
  if (valor instanceof Date) return celulaDeTexto(formatarDataCsv(valor) ?? '')
  if (tipo === 'texto') return celulaDeTexto(String(valor))
  if (typeof valor !== 'number' || !Number.isFinite(valor)) return celulaDeTexto(String(valor))
  if (tipo === 'inteiro') return formatarInteiroCsv(valor)
  if (tipo === 'centavos') return formatarCentavosCsv(valor)
  return formatarPercentualCsv(valor)
}

/**
 * O arquivo inteiro: BOM, cabeçalho com os títulos e uma linha por registro, todas terminadas em
 * CRLF. Os títulos seguem a regra das células de texto. Células a mais numa linha são ignoradas;
 * a menos viram vazias.
 */
export function gerarCsv(
  colunas: readonly ColunaExportacaoCsv[],
  linhas: readonly (readonly CelulaCsv[])[],
): string {
  const cabecalho = colunas.map((coluna) => celulaDeTexto(coluna.titulo))
  const corpo = linhas.map((linha) =>
    colunas.map((coluna, indice) => formatarCelulaCsv(linha[indice], coluna.tipo)),
  )
  return (
    BOM_CSV +
    [cabecalho, ...corpo]
      .map((celulas) => celulas.join(SEPARADOR_EXPORTACAO_CSV) + QUEBRA_LINHA_CSV)
      .join('')
  )
}
