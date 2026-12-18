import {
  descendentes,
  type ContagemResumo,
  type EscopoContagem,
  type Local,
  type ProgressoContagem,
  type StatusContagem,
} from '@becas/shared'
import { pluralizar } from '@/features/almoxarifado'

export type VarianteBadgeContagem = 'outline' | 'warning' | 'success' | 'neutral'

/** O sinal é o texto do status; a cor só reforça. */
export const VARIANTE_STATUS_CONTAGEM: Record<StatusContagem, VarianteBadgeContagem> = {
  ABERTA: 'outline',
  EM_REVISAO: 'warning',
  APROVADA: 'success',
  CANCELADA: 'neutral',
}

export function tituloDaContagem(numero: number): string {
  return `Contagem ${numero}`
}

/** "Sala do acervo > Arara A, só Faixa"; sem local, "Faixa, em todo o almoxarifado". */
export function descreverEscopo(escopo: EscopoContagem): string {
  const { local, tipoPeca } = escopo
  if (local && tipoPeca) return `${local.caminho}, só ${tipoPeca.nome}`
  if (local) return local.caminho
  if (tipoPeca) return `${tipoPeca.nome}, em todo o almoxarifado`
  return '-'
}

/** Aberta e cega: o servidor esconde os números do sistema e a tela não pode supor nenhum deles. */
export function estaCega(contagem: Pick<ContagemResumo, 'status' | 'cega'>): boolean {
  return contagem.status === 'ABERTA' && contagem.cega
}

function parte(feitos: number, esperados: number | undefined, um: string, varios: string): string {
  if (esperados === undefined) return pluralizar(feitos, um, varios)
  return `${feitos} de ${pluralizar(esperados, um, varios)}`
}

/**
 * "3 de 12 peças lidas, 1 de 4 grupos contados, 2 encontrados fora do previsto". Na cega aberta só
 * vêm os numeradores, sem o que era esperado nem os encontrados.
 */
export function descreverProgresso(progresso: ProgressoContagem): string {
  const partes = [
    parte(progresso.unidadesLidas, progresso.unidadesEsperadas, 'peça lida', 'peças lidas'),
    parte(progresso.baldesContados, progresso.baldesEsperados, 'grupo contado', 'grupos contados'),
  ]
  if (progresso.encontrados !== undefined && progresso.encontrados > 0) {
    partes.push(
      pluralizar(
        progresso.encontrados,
        'encontrado fora do previsto',
        'encontrados fora do previsto',
      ),
    )
  }
  return partes.join(', ')
}

/** Progresso para a lista: na cega aberta ele não vem, e a tela diz por quê. */
export function progressoDaLista(contagem: ContagemResumo): string {
  if (contagem.progresso === undefined) return 'Contagem cega: números só depois de encerrar'
  return descreverProgresso(contagem.progresso)
}

/** Divergências da lista: só existem fora da cega aberta e depois de alguma classificação. */
export function divergenciasDaLista(contagem: ContagemResumo): string {
  if (contagem.divergencias === undefined) return '-'
  if (contagem.divergencias === 0) return 'Nenhuma'
  return String(contagem.divergencias)
}

/**
 * Locais onde dá para ler ou contar nesta contagem: o local do escopo e o que está dentro dele, só
 * os ativos. Escopo só de tipo aceita qualquer local ativo. O servidor confere de novo (o escopo
 * ficou congelado na abertura).
 */
export function locaisDaContagem(escopo: EscopoContagem, locais: readonly Local[]): Local[] {
  const ativos = locais.filter((l) => l.ativoEfetivo)
  if (!escopo.local) return ativos
  const doRamo = new Set(descendentes(escopo.local.id, locais))
  return ativos.filter((l) => doRamo.has(l.id))
}
