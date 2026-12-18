import { podeNoEstoque, type PapelEquipe, type StatusContagem } from '@becas/shared'

export type AcaoContagem = 'encerrar' | 'aprovar' | 'reabrir' | 'cancelar'

export interface AcaoDaContagem {
  acao: AcaoContagem
  rotulo: string
  /** A ação que o estado pede: vai em destaque no cabeçalho. */
  destaque: boolean
  habilitada: boolean
  /** Por que está desabilitada, escrito ao lado do botão. */
  motivo: string | null
}

export const MOTIVO_SO_ADMIN_APROVA = 'Só o administrador aprova a contagem.'

function acao(
  nome: AcaoContagem,
  rotulo: string,
  destaque: boolean,
  motivo: string | null = null,
): AcaoDaContagem {
  return { acao: nome, rotulo, destaque, habilitada: motivo === null, motivo }
}

/**
 * Ações do cabeçalho por status e papel (§2.2 do plano da F3): aberta pede Encerrar; em revisão
 * pede Aprovar (só ADMIN; os demais veem o botão desabilitado com o motivo) e permite Reabrir;
 * Cancelar fica sempre por último. Aprovada e cancelada não têm ação.
 */
export function acoesDaContagem(status: StatusContagem, papel: PapelEquipe): AcaoDaContagem[] {
  if (!podeNoEstoque(papel, 'contar')) return []
  if (status === 'ABERTA') {
    return [acao('encerrar', 'Encerrar contagem', true), acao('cancelar', 'Cancelar', false)]
  }
  if (status === 'EM_REVISAO') {
    const aprova = podeNoEstoque(papel, 'aprovarContagem')
    return [
      acao('aprovar', 'Aprovar e ajustar estoque', true, aprova ? null : MOTIVO_SO_ADMIN_APROVA),
      acao('reabrir', 'Reabrir para recontar', false),
      acao('cancelar', 'Cancelar', false),
    ]
  }
  return []
}

/** Texto da aba de divergências quando ainda (ou já) não há o que mostrar. */
export function motivoSemDivergencias(status: StatusContagem): string | null {
  if (status === 'ABERTA') return 'Encerre a contagem para ver as divergências.'
  if (status === 'CANCELADA') return 'Contagem cancelada: nada foi ajustado no estoque.'
  return null
}
