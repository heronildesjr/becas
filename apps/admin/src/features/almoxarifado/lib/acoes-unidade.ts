import {
  TIPOS_MOVIMENTO_MANUAL,
  podeNoAlmoxarifado,
  tiposPossiveis,
  type PapelEquipe,
  type UnidadeResumo,
} from '@becas/shared'
import {
  ROTULO_ACAO,
  opcoesDeCondicao,
  type AlvoMovimento,
  type TipoDeAcao,
} from './formulario-movimento'

export interface AcaoUnidade {
  tipo: TipoDeAcao
  rotulo: string
  /** Ação irreversível ou grave: segue em menu à parte, com cor de destaque. */
  destrutiva: boolean
}

type PecaParaAcao = Pick<UnidadeResumo, 'condicao' | 'status' | 'local' | 'reavaliacao'>

/**
 * O que a ficha e as listas oferecem para uma unidade, por papel. O atendente só lê; baixa é só do
 * administrador. Só aparecem os tipos que a peça aceita agora (a regra é a mesma da API, vinda do shared).
 */
export function acoesDaUnidade(
  unidade: PecaParaAcao,
  papel: PapelEquipe | undefined,
): AcaoUnidade[] {
  if (papel === undefined || !podeNoAlmoxarifado(papel, 'operar')) return []
  const possiveis = tiposPossiveis(
    { condicao: unidade.condicao, status: unidade.status, localId: unidade.local?.id ?? null },
    'UNITARIO',
  )
  // Mudar a condição de uma peça que já está na pior, e que não espera reavaliação, não tem o que escolher.
  const referencia = {
    estado: {
      condicao: unidade.condicao,
      status: unidade.status,
      localId: unidade.local?.id ?? null,
    },
    rastreio: 'UNITARIO' as const,
    reavaliacaoPendente: unidade.reavaliacao.pendente,
  }
  const temOpcoes = (tipo: TipoDeAcao): boolean =>
    tipo === 'MUDANCA_CONDICAO' || tipo === 'RESTAURACAO'
      ? opcoesDeCondicao(tipo, referencia).length > 0
      : true
  const acoes: AcaoUnidade[] = TIPOS_MOVIMENTO_MANUAL.filter(
    (tipo) => possiveis.includes(tipo) && temOpcoes(tipo),
  ).map((tipo) => ({ tipo, rotulo: ROTULO_ACAO[tipo], destrutiva: tipo === 'EXTRAVIO' }))
  if (possiveis.includes('BAIXA') && podeNoAlmoxarifado(papel, 'baixar')) {
    acoes.push({ tipo: 'BAIXA', rotulo: ROTULO_ACAO.BAIXA, destrutiva: true })
  }
  return acoes
}

/** A unidade como alvo de um movimento. */
export function alvoDaUnidade(unidade: UnidadeResumo): AlvoMovimento {
  return {
    rotulo: unidade.codigo,
    descricao: unidade.variante.rotulo,
    rastreio: 'UNITARIO',
    unidades: [unidade.id],
    saldos: [],
    estado: {
      condicao: unidade.condicao,
      status: unidade.status,
      localId: unidade.local?.id ?? null,
    },
    reavaliacaoPendente: unidade.reavaliacao.pendente,
  }
}
