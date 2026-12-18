import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { montaveisRespostaSchema, resumoEstoqueSchema, type BlocoPainel } from '@becas/shared'
import type { z } from 'zod'
import { http } from '@/lib/http'
import { CHAVE_ESTOQUE } from './consulta'

/** Números da linha de cartões (painel e Início). O valor do acervo só vem para quem lê custo. */
export function useResumoEstoque(opcoes: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: [CHAVE_ESTOQUE, 'painel', 'resumo'],
    queryFn: () => http.get('/estoque/painel/resumo', resumoEstoqueSchema),
    enabled: opcoes.enabled ?? true,
  })
}

/** Montáveis de todos os kits ativos (por nome), com todas as cores de turma. */
export function useMontaveis(opcoes: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: [CHAVE_ESTOQUE, 'montaveis'],
    queryFn: async () => (await http.get('/estoque/montaveis', montaveisRespostaSchema)).data,
    enabled: opcoes.enabled ?? true,
  })
}

/**
 * Um bloco do painel, lido com o schema dele (`blocoCondicaoSchema` e afins). `meses` só nos que
 * aceitam (paradas, acuracidade, perdas).
 */
export function useBlocoPainel<T>(
  bloco: BlocoPainel,
  schema: z.ZodType<T>,
  opcoes: { meses?: number; enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: [CHAVE_ESTOQUE, 'painel', bloco, opcoes.meses ?? null],
    queryFn: () => http.get(`/estoque/painel/${bloco}`, schema, { meses: opcoes.meses }),
    enabled: opcoes.enabled ?? true,
    placeholderData: keepPreviousData,
  })
}
