import type { PapelEquipe } from '../auth/papeis'

export const PERMISSOES_ALMOXARIFADO = {
  /** Unidades, saldos, árvore de locais, linha do tempo, busca e resumo. */
  lerEstoque: ['ADMIN', 'ALMOXARIFE', 'ATENDENTE'],
  /** Lotes, fornecedores, custo e a lista geral de movimentos. */
  lerEntradas: ['ADMIN', 'ALMOXARIFE'],
  /** Entradas, movimentos, locais, fornecedores e fotos. */
  operar: ['ADMIN', 'ALMOXARIFE'],
  baixar: ['ADMIN'],
} as const satisfies Record<string, readonly PapelEquipe[]>

export type PermissaoAlmoxarifado = keyof typeof PERMISSOES_ALMOXARIFADO

export function podeNoAlmoxarifado(papel: PapelEquipe, permissao: PermissaoAlmoxarifado): boolean {
  const permitidos: readonly PapelEquipe[] = PERMISSOES_ALMOXARIFADO[permissao]
  return permitidos.includes(papel)
}
