import {
  TIPOS_MOVIMENTO_MANUAL,
  podeNoAlmoxarifado,
  tiposPossiveis,
  type EstadoPeca,
  type PapelEquipe,
  type Rastreio,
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
 * O que um estado de peça (de uma unidade ou de um balde de saldo) aceita agora, por papel. O
 * atendente só lê; baixa é só do administrador. Só aparecem os tipos que o estado aceita (a regra é
 * a mesma da API, vinda do shared).
 */
export function acoesDoEstado(
  estado: EstadoPeca,
  rastreio: Rastreio,
  reavaliacaoPendente: boolean,
  papel: PapelEquipe | undefined,
): AcaoUnidade[] {
  if (papel === undefined || !podeNoAlmoxarifado(papel, 'operar')) return []
  const possiveis = tiposPossiveis(estado, rastreio)
  // Mudar a condição de uma peça que já está na pior, e que não espera reavaliação, não tem o que escolher.
  const referencia = { estado, rastreio, reavaliacaoPendente }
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

/** O que a ficha e as listas oferecem para uma unidade, por papel. */
export function acoesDaUnidade(
  unidade: PecaParaAcao,
  papel: PapelEquipe | undefined,
): AcaoUnidade[] {
  return acoesDoEstado(
    { condicao: unidade.condicao, status: unidade.status, localId: unidade.local?.id ?? null },
    'UNITARIO',
    unidade.reavaliacao.pendente,
    papel,
  )
}

export interface AcoesOrganizadas {
  /** A ação que o estado da peça pede agora; no máximo uma. */
  primaria: AcaoUnidade | null
  /** As frequentes, sempre à vista. */
  secundarias: AcaoUnidade[]
  /** O resto, no menu "Mais ações". */
  menu: AcaoUnidade[]
  /** Irreversíveis ou graves, no fim do menu. */
  graves: AcaoUnidade[]
}

const PRIMARIA_POR_ORDEM: readonly TipoDeAcao[] = [
  'SAIDA',
  'RETORNO',
  'RETORNO_HIGIENIZACAO',
  'RETORNO_MANUTENCAO',
]
const SECUNDARIAS_POR_ORDEM: readonly TipoDeAcao[] = [
  'SAIDA',
  'RETORNO',
  'TRANSFERENCIA_LOCAL',
  'MUDANCA_CONDICAO',
]
const MAX_SECUNDARIAS = 2

/**
 * Hierarquia das ações da ficha. Peça na fila de reavaliação: "Reavaliar" (a mudança de condição,
 * que já oferece "manter") é a primária. Senão, a saída ou o retorno que o estado aceita. Transferir
 * e mudar a condição ficam à vista; o resto vai ao menu, e as graves por último.
 */
export function organizarAcoes(
  acoes: readonly AcaoUnidade[],
  reavaliacaoPendente: boolean,
): AcoesOrganizadas {
  const comuns = acoes.filter((a) => !a.destrutiva)
  const graves = acoes.filter((a) => a.destrutiva)
  const reavaliar = reavaliacaoPendente
    ? comuns.find((a) => a.tipo === 'MUDANCA_CONDICAO')
    : undefined
  const primaria: AcaoUnidade | null = reavaliar
    ? { ...reavaliar, rotulo: 'Reavaliar' }
    : (PRIMARIA_POR_ORDEM.map((t) => comuns.find((a) => a.tipo === t)).find(
        (a) => a !== undefined,
      ) ?? null)
  const restantes = comuns.filter((a) => a.tipo !== primaria?.tipo)
  const secundarias = SECUNDARIAS_POR_ORDEM.map((t) => restantes.find((a) => a.tipo === t))
    .filter((a): a is AcaoUnidade => a !== undefined)
    .slice(0, MAX_SECUNDARIAS)
  const menu = restantes.filter((a) => !secundarias.includes(a))
  return { primaria, secundarias, menu, graves }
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
