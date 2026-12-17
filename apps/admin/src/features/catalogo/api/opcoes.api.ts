import { useMemo } from 'react'
import { useGrades } from './grades.api'
import { useModelos } from './modelos.api'
import { useTiposPeca } from './tipos.api'
import { PARAMS_OPCOES } from './consulta'

/** Limite do `pageSize` da API: acima disso o seletor corta e avisa. */
const LIMITE_OPCOES = 100

/** Todas as grades (ativas ou não), para consulta de tamanhos por id. */
const PARAMS_TODAS = { pageSize: LIMITE_OPCOES, sort: 'nome' }

/** Grades ativas para escolher em formulário. */
export function useOpcoesGrades() {
  const q = useGrades(PARAMS_OPCOES)
  const itens = useMemo(() => (q.data?.data ?? []).filter((g) => g.ativo), [q.data])
  return { itens, truncado: (q.data?.meta.total ?? 0) > LIMITE_OPCOES, isLoading: q.isLoading }
}

/** Grades de qualquer situação, para achar os tamanhos do tipo de um modelo. */
export function useTodasGrades() {
  const q = useGrades(PARAMS_TODAS)
  const itens = useMemo(() => q.data?.data ?? [], [q.data])
  return { itens, isLoading: q.isLoading }
}

/** Tipos ativos cuja grade também está ativa ("ativo efetivo"). */
export function useOpcoesTipos() {
  const q = useTiposPeca(PARAMS_OPCOES)
  const itens = useMemo(
    () => (q.data?.data ?? []).filter((t) => t.ativo && t.grade.ativo),
    [q.data],
  )
  return { itens, truncado: (q.data?.meta.total ?? 0) > LIMITE_OPCOES, isLoading: q.isLoading }
}

/** Modelos ativos cujo tipo também está ativo ("ativo efetivo"). */
export function useOpcoesModelos() {
  const q = useModelos(PARAMS_OPCOES)
  const itens = useMemo(
    () => (q.data?.data ?? []).filter((m) => m.ativo && m.tipoPeca.ativo),
    [q.data],
  )
  return { itens, truncado: (q.data?.meta.total ?? 0) > LIMITE_OPCOES, isLoading: q.isLoading }
}

export const AVISO_LIMITE_OPCOES = `Mostrando só os ${LIMITE_OPCOES} primeiros.`

/** Todos os tipos (ativos ou não), para filtros de lista. */
export function useTodosTipos() {
  const q = useTiposPeca(PARAMS_TODAS)
  return useMemo(() => q.data?.data ?? [], [q.data])
}

/** Todos os modelos (ativos ou não), para filtros de lista. */
export function useTodosModelos() {
  const q = useModelos(PARAMS_TODAS)
  return useMemo(() => q.data?.data ?? [], [q.data])
}
