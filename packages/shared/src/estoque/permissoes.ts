import type { PapelEquipe } from '../auth/papeis'

/** Papéis do estoque (D-095): painel para todos (o atendente sem custo), aprovar só o ADMIN. */
export const PERMISSOES_ESTOQUE = {
  /** Painel, montáveis e resumo. */
  lerPainel: ['ADMIN', 'ALMOXARIFE', 'ATENDENTE'],
  /** Valor do acervo, custo das perdas e coluna de custo nas exportações. */
  lerCusto: ['ADMIN', 'ALMOXARIFE'],
  /** Abrir, ler, contar, encerrar, reabrir e cancelar contagens. */
  contar: ['ADMIN', 'ALMOXARIFE'],
  aprovarContagem: ['ADMIN'],
  lerAlertas: ['ADMIN', 'ALMOXARIFE'],
} as const satisfies Record<string, readonly PapelEquipe[]>

export type PermissaoEstoque = keyof typeof PERMISSOES_ESTOQUE

export function podeNoEstoque(papel: PapelEquipe, permissao: PermissaoEstoque): boolean {
  const permitidos: readonly PapelEquipe[] = PERMISSOES_ESTOQUE[permissao]
  return permitidos.includes(papel)
}
