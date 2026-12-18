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

export const MOTIVO_AGUARDANDO_APROVACAO =
  'Aguardando aprovação do administrador. Só ele aprova e ajusta o estoque.'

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
 * pede Aprovar e permite Reabrir; Cancelar fica sempre por último. Quem não aprova não vê o
 * Aprovar desabilitado como botão principal: Reabrir fica em destaque e a página escreve
 * `avisoDaContagem` (F3-INVENTARIO-16). Aprovada e cancelada não têm ação.
 */
export function acoesDaContagem(status: StatusContagem, papel: PapelEquipe): AcaoDaContagem[] {
  if (!podeNoEstoque(papel, 'contar')) return []
  if (status === 'ABERTA') {
    return [
      acao('encerrar', 'Encerrar contagem', true),
      acao('cancelar', 'Cancelar contagem', false),
    ]
  }
  if (status === 'EM_REVISAO') {
    if (!podeNoEstoque(papel, 'aprovarContagem')) {
      return [
        acao('reabrir', 'Reabrir para recontar', true),
        acao('cancelar', 'Cancelar contagem', false),
      ]
    }
    return [
      acao('aprovar', 'Aprovar e ajustar estoque', true),
      acao('reabrir', 'Reabrir para recontar', false),
      acao('cancelar', 'Cancelar contagem', false),
    ]
  }
  return []
}

/** Linha de status para quem não pode agir sobre o próximo passo. */
export function avisoDaContagem(status: StatusContagem, papel: PapelEquipe): string | null {
  if (status !== 'EM_REVISAO' || !podeNoEstoque(papel, 'contar')) return null
  return podeNoEstoque(papel, 'aprovarContagem') ? null : MOTIVO_AGUARDANDO_APROVACAO
}

/** Encerrar espera o que ainda está a caminho: leituras na fila e números digitados. */
export function motivoParaNaoEncerrar(leiturasNaFila: number, gruposSemSalvar: number) {
  if (leiturasNaFila > 0) {
    return `Aguarde o fim das leituras: ${leiturasNaFila} ainda ${leiturasNaFila === 1 ? 'vai' : 'vão'} ao servidor.`
  }
  if (gruposSemSalvar > 0) {
    return `Salve a contagem por quantidade antes: ${gruposSemSalvar} ${gruposSemSalvar === 1 ? 'grupo digitado' : 'grupos digitados'} sem salvar.`
  }
  return null
}

/** Texto da aba de divergências quando ainda (ou já) não há o que mostrar. */
export function motivoSemDivergencias(status: StatusContagem): string | null {
  if (status === 'ABERTA') return 'Encerre a contagem para ver as divergências.'
  if (status === 'CANCELADA') return 'Contagem cancelada: nada foi ajustado no estoque.'
  return null
}
