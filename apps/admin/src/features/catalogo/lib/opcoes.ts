import type { FilterOption } from '@becas/ui'

/** Valor do filtro "sem filtro" nos `FilterSelect` (o Select do Radix não aceita vazio). */
export const TODOS = 'todos'

export const OPCOES_SITUACAO: FilterOption[] = [
  { value: TODOS, label: 'Todas as situações' },
  { value: 'true', label: 'Ativos' },
  { value: 'false', label: 'Inativos' },
]
