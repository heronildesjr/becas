import type { PapelEquipe } from '../auth/papeis'

/** Papéis da disponibilidade (D-126): por HTTP, só a consulta, para toda a equipe. */
export const PERMISSOES_DISPONIBILIDADE = {
  consultar: ['ADMIN', 'ALMOXARIFE', 'ATENDENTE'],
} as const satisfies Record<string, readonly PapelEquipe[]>
