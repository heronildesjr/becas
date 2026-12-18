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

/** "1 peça e 2 grupos encontrados fora do previsto"; nada quando não houve. */
function foraDoPrevisto(unidades: number, grupos: number): string | null {
  const partes = [
    unidades > 0 ? pluralizar(unidades, 'peça', 'peças') : null,
    grupos > 0 ? pluralizar(grupos, 'grupo', 'grupos') : null,
  ].filter((p): p is string => p !== null)
  if (partes.length === 0) return null
  const total = unidades + grupos
  return `${partes.join(' e ')} ${total === 1 ? 'encontrado' : 'encontrados'} fora do previsto`
}

/**
 * Progresso por extenso: "9 de 15 peças esperadas lidas, 2 de 11 grupos contados, 1 peça
 * encontrada fora do previsto". O numerador conta só o esperado; o que apareceu fora do previsto
 * vem à parte; parte sem nada esperado não aparece (nada de "de 0", F3-INVENTARIO-01). Na cega
 * aberta só vêm os numeradores, que somam esperado e encontrado.
 */
export function descreverProgresso(progresso: ProgressoContagem): string {
  const { unidadesEsperadas, baldesEsperados } = progresso
  if (unidadesEsperadas === undefined || baldesEsperados === undefined) {
    return [
      pluralizar(progresso.unidadesLidas, 'peça lida', 'peças lidas'),
      pluralizar(progresso.baldesContados, 'grupo contado', 'grupos contados'),
    ].join(', ')
  }
  const lidas = progresso.unidadesEsperadasLidas ?? progresso.unidadesLidas
  const contados = progresso.baldesEsperadosContados ?? progresso.baldesContados
  const partes = [
    unidadesEsperadas > 0
      ? `${lidas} de ${pluralizar(unidadesEsperadas, 'peça esperada lida', 'peças esperadas lidas')}`
      : null,
    baldesEsperados > 0
      ? `${contados} de ${pluralizar(baldesEsperados, 'grupo contado', 'grupos contados')}`
      : null,
    foraDoPrevisto(
      progresso.unidadesEncontradas ?? progresso.unidadesLidas - lidas,
      progresso.baldesEncontrados ?? progresso.baldesContados - contados,
    ),
  ].filter((p): p is string => p !== null)
  return partes.length > 0 ? partes.join(', ') : 'Nada esperado neste escopo'
}

/** Progresso curto, para a lista e o card: "9/15 peças · 2/11 grupos · 1 fora do previsto". */
export function progressoCurto(progresso: ProgressoContagem): string {
  const { unidadesEsperadas, baldesEsperados } = progresso
  if (unidadesEsperadas === undefined || baldesEsperados === undefined) {
    return `${pluralizar(progresso.unidadesLidas, 'peça lida', 'peças lidas')} · ${pluralizar(progresso.baldesContados, 'grupo', 'grupos')}`
  }
  const lidas = progresso.unidadesEsperadasLidas ?? progresso.unidadesLidas
  const contados = progresso.baldesEsperadosContados ?? progresso.baldesContados
  const fora =
    (progresso.unidadesEncontradas ?? progresso.unidadesLidas - lidas) +
    (progresso.baldesEncontrados ?? progresso.baldesContados - contados)
  const partes = [
    unidadesEsperadas > 0 ? `${lidas}/${unidadesEsperadas} peças` : null,
    baldesEsperados > 0 ? `${contados}/${baldesEsperados} grupos` : null,
    fora > 0 ? `${fora} fora do previsto` : null,
  ].filter((p): p is string => p !== null)
  return partes.length > 0 ? partes.join(' · ') : 'Nada esperado'
}

/** Progresso para a lista: na cega aberta ele não vem, e a tela diz por quê. */
export function progressoDaLista(contagem: ContagemResumo): string {
  if (contagem.progresso === undefined) return 'Cega: números depois de encerrar'
  return progressoCurto(contagem.progresso)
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
