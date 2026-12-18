import type { Response } from 'express'
import { hojeNoFuso } from '@becas/shared'
import { conflito } from './erro-api'

/** Teto de linhas das exportações do servidor (§4.8 do plano da F3), conferido por `COUNT` antes. */
export const MAX_LINHAS_EXPORTACAO = 20_000

/** 409 em `q` quando o filtro passa do teto: a exportação não é feita pela metade. */
export function exigirDentroDoTeto(total: number): void {
  if (total > MAX_LINHAS_EXPORTACAO) {
    const mensagem = `Mais de ${MAX_LINHAS_EXPORTACAO.toLocaleString('pt-BR')} linhas (${total.toLocaleString('pt-BR')}): filtre antes de exportar`
    throw conflito(mensagem, [{ path: 'q', message: mensagem }])
  }
}

/** "unidades" vira "unidades-2026-12-18.csv" (data no fuso do negócio). Só a-z, 0-9 e hífen. */
export function nomeDoArquivoCsv(base: string, hoje: string = hojeNoFuso()): string {
  const limpo = base
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${limpo === '' ? 'exportacao' : limpo}-${hoje}.csv`
}

/**
 * Prepara a resposta `text/csv` (D-100): tipo com charset, anexo com o nome do arquivo e sem
 * cache. O controller devolve o texto de `gerarCsv` (usar com `@Res({ passthrough: true })`).
 */
export function prepararRespostaCsv(res: Response, base: string): void {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8')
  res.setHeader('Content-Disposition', `attachment; filename="${nomeDoArquivoCsv(base)}"`)
  res.setHeader('Cache-Control', 'no-store')
}
