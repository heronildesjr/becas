import { CONDICOES, type Condicao, type Rastreio } from '../catalogo/enums'
import { indiceCondicao } from '../catalogo/condicao'
import {
  ROTULO_STATUS,
  TIPOS_MOVIMENTO,
  statusTemLocal,
  type MotivoBaixa,
  type StatusUnidade,
  type TipoMovimento,
} from './enums'

export interface EstadoPeca {
  condicao: Condicao
  status: StatusUnidade
  localId: string | null
}

export interface ParametrosMovimento {
  /** SAIDA e RETORNO: para onde a peça vai. AJUSTE_INVENTARIO: o destino esperado (falta, EXTRAVIADA; sobra, DISPONIVEL). */
  destino?: StatusUnidade
  /** Local de destino quando o status de destino tem local. */
  localParaId?: string | null
  /** MUDANCA_CONDICAO e RESTAURACAO: a condição nova. Entrada e sobra de inventário: a condição informada. */
  condicaoPara?: Condicao
  /** BAIXA. */
  motivoBaixa?: MotivoBaixa
}

/**
 * - `mantem`: o local de destino é o de origem (ou nenhum, quando o status não tem local).
 * - `sai`: a peça deixa o local e o destino não tem local.
 * - `entra`: o destino tem local, escolhido em `localParaId`.
 * - `troca`: como `entra`, mas o local novo precisa ser diferente do atual.
 * - `fora`: a peça já estava fora do almoxarifado e continua.
 */
export type EfeitoNoLocal = 'mantem' | 'sai' | 'entra' | 'troca' | 'fora'

export interface RegraTransicao {
  /** Número da linha na tabela do §2.2 do plano da F2. */
  linha: number
  tipo: TipoMovimento
  de: StatusUnidade | null
  para: StatusUnidade
  modos: readonly Rastreio[]
  local: EfeitoNoLocal
  contaUso: boolean
  origem: 'diagrama' | 'acrescimo' | 'regra'
}

const U: readonly Rastreio[] = ['UNITARIO']
const Q: readonly Rastreio[] = ['QUANTIDADE']
const UQ: readonly Rastreio[] = ['UNITARIO', 'QUANTIDADE']

function regra(
  linha: number,
  tipo: TipoMovimento,
  de: StatusUnidade | null,
  para: StatusUnidade,
  modos: readonly Rastreio[],
  local: EfeitoNoLocal,
  origem: RegraTransicao['origem'],
  contaUso = false,
): RegraTransicao {
  return { linha, tipo, de, para, modos, local, contaUso, origem }
}

/** As 21 linhas do §2.2, desdobradas por tipo e por status de origem. Tudo fora daqui é rejeitado. */
export const TRANSICOES: readonly RegraTransicao[] = [
  regra(1, 'ENTRADA_COMPRA', null, 'DISPONIVEL', UQ, 'entra', 'regra'),
  regra(1, 'ENTRADA_LEGADO', null, 'DISPONIVEL', UQ, 'entra', 'regra'),
  regra(2, 'SAIDA', 'DISPONIVEL', 'SEPARADA', U, 'mantem', 'diagrama'),
  regra(3, 'SAIDA', 'SEPARADA', 'EM_USO', U, 'sai', 'diagrama'),
  regra(4, 'SAIDA', 'DISPONIVEL', 'EM_USO', UQ, 'sai', 'acrescimo'),
  regra(5, 'RETORNO', 'EM_USO', 'HIGIENIZACAO', UQ, 'fora', 'diagrama', true),
  regra(6, 'RETORNO', 'EM_USO', 'DISPONIVEL', UQ, 'entra', 'acrescimo', true),
  regra(7, 'RETORNO', 'SEPARADA', 'DISPONIVEL', U, 'entra', 'acrescimo'),
  regra(8, 'ENVIO_HIGIENIZACAO', 'DISPONIVEL', 'HIGIENIZACAO', UQ, 'sai', 'acrescimo'),
  regra(9, 'RETORNO_HIGIENIZACAO', 'HIGIENIZACAO', 'DISPONIVEL', UQ, 'entra', 'diagrama'),
  regra(10, 'ENVIO_MANUTENCAO', 'HIGIENIZACAO', 'MANUTENCAO', UQ, 'fora', 'diagrama'),
  regra(11, 'ENVIO_MANUTENCAO', 'DISPONIVEL', 'MANUTENCAO', UQ, 'sai', 'acrescimo'),
  regra(12, 'RETORNO_MANUTENCAO', 'MANUTENCAO', 'DISPONIVEL', UQ, 'entra', 'diagrama'),
  regra(13, 'TRANSFERENCIA_LOCAL', 'DISPONIVEL', 'DISPONIVEL', UQ, 'troca', 'regra'),
  regra(13, 'TRANSFERENCIA_LOCAL', 'SEPARADA', 'SEPARADA', U, 'troca', 'regra'),
  regra(14, 'MUDANCA_CONDICAO', 'DISPONIVEL', 'DISPONIVEL', UQ, 'mantem', 'regra'),
  regra(14, 'MUDANCA_CONDICAO', 'HIGIENIZACAO', 'HIGIENIZACAO', UQ, 'mantem', 'regra'),
  regra(14, 'MUDANCA_CONDICAO', 'MANUTENCAO', 'MANUTENCAO', UQ, 'mantem', 'regra'),
  regra(15, 'RESTAURACAO', 'DISPONIVEL', 'DISPONIVEL', UQ, 'mantem', 'regra'),
  regra(15, 'RESTAURACAO', 'MANUTENCAO', 'MANUTENCAO', UQ, 'mantem', 'regra'),
  regra(16, 'EXTRAVIO', 'EM_USO', 'EXTRAVIADA', UQ, 'fora', 'diagrama'),
  regra(17, 'EXTRAVIO', 'HIGIENIZACAO', 'EXTRAVIADA', UQ, 'fora', 'acrescimo'),
  regra(17, 'EXTRAVIO', 'MANUTENCAO', 'EXTRAVIADA', UQ, 'fora', 'acrescimo'),
  regra(18, 'BAIXA', 'DISPONIVEL', 'BAIXADA', UQ, 'sai', 'diagrama'),
  regra(18, 'BAIXA', 'MANUTENCAO', 'BAIXADA', UQ, 'sai', 'diagrama'),
  regra(19, 'BAIXA', 'EXTRAVIADA', 'BAIXADA', U, 'fora', 'acrescimo'),
  regra(20, 'AJUSTE_INVENTARIO', 'DISPONIVEL', 'EXTRAVIADA', UQ, 'sai', 'regra'),
  regra(20, 'AJUSTE_INVENTARIO', 'SEPARADA', 'EXTRAVIADA', U, 'sai', 'regra'),
  regra(21, 'AJUSTE_INVENTARIO', 'EXTRAVIADA', 'DISPONIVEL', U, 'entra', 'regra'),
  regra(21, 'AJUSTE_INVENTARIO', null, 'DISPONIVEL', Q, 'entra', 'regra'),
]

export type CampoFalha = 'status' | 'condicao' | 'localParaId' | 'destino' | 'motivoBaixa'

export type ResultadoTransicao =
  | { ok: true; para: EstadoPeca; contaUso: boolean; gravaAvaliacao: boolean }
  | { ok: false; campo: CampoFalha; mensagem: string; faltando: boolean }

/** `faltando`: o parâmetro nem foi informado (400); senão a peça não aceita o que foi pedido (409). */
function falha(campo: CampoFalha, mensagem: string, faltando = false): ResultadoTransicao {
  return { ok: false, campo, mensagem, faltando }
}

const ACAO_DO_TIPO: Record<TipoMovimento, string> = {
  ENTRADA_COMPRA: 'dar entrada',
  ENTRADA_LEGADO: 'dar entrada',
  SAIDA: 'sair',
  RETORNO: 'retornar',
  TRANSFERENCIA_LOCAL: 'trocar de local',
  MUDANCA_CONDICAO: 'mudar de condição',
  RESTAURACAO: 'ser restaurada',
  ENVIO_HIGIENIZACAO: 'ir para a higienização',
  RETORNO_HIGIENIZACAO: 'voltar da higienização',
  ENVIO_MANUTENCAO: 'ir para a manutenção',
  RETORNO_MANUTENCAO: 'voltar da manutenção',
  AJUSTE_INVENTARIO: 'ser ajustada no inventário',
  EXTRAVIO: 'ser dada como extraviada',
  BAIXA: 'ser baixada',
}

function juntar(itens: readonly string[]): string {
  if (itens.length <= 1) return itens.join('')
  return `${itens.slice(0, -1).join(', ')} ou ${itens[itens.length - 1] ?? ''}`
}

/** Condições que a mudança aceita: pior que a atual; a mesma só em peça unitária ("condição mantida"). */
export function condicoesParaMudanca(atual: Condicao, rastreio: Rastreio): Condicao[] {
  const base = indiceCondicao(atual)
  return CONDICOES.filter((c) =>
    rastreio === 'UNITARIO' ? indiceCondicao(c) >= base : indiceCondicao(c) > base,
  )
}

/** Condições que a restauração aceita: melhores que a atual, nunca `NOVA`. */
export function condicoesParaRestauracao(atual: Condicao): Condicao[] {
  const base = indiceCondicao(atual)
  return CONDICOES.filter((c) => c !== 'NOVA' && indiceCondicao(c) < base)
}

function regrasDoEstado(
  tipo: TipoMovimento,
  status: StatusUnidade | null,
  rastreio: Rastreio,
): RegraTransicao[] {
  return TRANSICOES.filter((r) => r.tipo === tipo && r.de === status && r.modos.includes(rastreio))
}

/** Tipos que a peça aceita agora (para o admin montar os botões da ficha e marcar linhas na leitura). */
export function tiposPossiveis(estado: EstadoPeca, rastreio: Rastreio): TipoMovimento[] {
  return TIPOS_MOVIMENTO.filter((tipo) => {
    if (regrasDoEstado(tipo, estado.status, rastreio).length === 0) return false
    if (tipo === 'MUDANCA_CONDICAO')
      return condicoesParaMudanca(estado.condicao, rastreio).length > 0
    if (tipo === 'RESTAURACAO') return condicoesParaRestauracao(estado.condicao).length > 0
    return true
  })
}

/** "B0000018 está Em uso: só pode retornar ou ser dada como extraviada." */
export function mensagemTransicaoInvalida(
  tipo: TipoMovimento,
  estado: EstadoPeca,
  opcoes: { codigo?: string; rastreio?: Rastreio } = {},
): string {
  const quem = opcoes.codigo ?? 'A peça'
  if (tipo === 'ENTRADA_COMPRA' || tipo === 'ENTRADA_LEGADO') {
    return `${quem} já existe no estoque: a entrada vale só para peça nova.`
  }
  const rotulo = ROTULO_STATUS[estado.status]
  const acoes = tiposPossiveis(estado, opcoes.rastreio ?? 'UNITARIO')
    .filter((t) => t !== 'AJUSTE_INVENTARIO')
    .map((t) => ACAO_DO_TIPO[t])
  if (acoes.length === 0) return `${quem} está ${rotulo}: não aceita mais movimentos.`
  return `${quem} está ${rotulo}: só pode ${juntar(acoes)}.`
}

function destinoDaCondicao(
  tipo: TipoMovimento,
  de: EstadoPeca | null,
  regra: RegraTransicao,
  parametros: ParametrosMovimento,
  rastreio: Rastreio,
): { ok: true; condicao: Condicao } | { ok: false; resultado: ResultadoTransicao } {
  const { condicaoPara } = parametros
  if (de === null) {
    if (condicaoPara === undefined) {
      return { ok: false, resultado: falha('condicao', 'Informe a condição da peça.', true) }
    }
    return { ok: true, condicao: condicaoPara }
  }
  if (tipo === 'MUDANCA_CONDICAO') {
    if (condicaoPara === undefined) {
      return { ok: false, resultado: falha('condicao', 'Escolha a nova condição.', true) }
    }
    if (!condicoesParaMudanca(de.condicao, rastreio).includes(condicaoPara)) {
      const mensagem =
        condicaoPara === de.condicao
          ? 'A condição escolhida é a mesma da peça.'
          : 'A mudança de condição só pode piorar a peça. Para melhorar, use a restauração.'
      return { ok: false, resultado: falha('condicao', mensagem) }
    }
    return { ok: true, condicao: condicaoPara }
  }
  if (tipo === 'RESTAURACAO') {
    if (condicaoPara === undefined) {
      return { ok: false, resultado: falha('condicao', 'Escolha a condição restaurada.', true) }
    }
    if (!condicoesParaRestauracao(de.condicao).includes(condicaoPara)) {
      const mensagem =
        condicaoPara === 'NOVA'
          ? 'Uma peça restaurada nunca volta a ser nova.'
          : 'A restauração precisa deixar a peça em condição melhor que a atual.'
      return { ok: false, resultado: falha('condicao', mensagem) }
    }
    return { ok: true, condicao: condicaoPara }
  }
  if (tipo === 'RETORNO' && regra.contaUso && de.condicao === 'NOVA') {
    return { ok: true, condicao: 'SEMINOVA' }
  }
  return { ok: true, condicao: de.condicao }
}

/** Decide a transição de uma peça. Não consulta banco: local ativo e existência ficam no service. */
export function calcularTransicao(
  tipo: TipoMovimento,
  de: EstadoPeca | null,
  parametros: ParametrosMovimento,
  rastreio: Rastreio,
): ResultadoTransicao {
  const candidatas = regrasDoEstado(tipo, de?.status ?? null, rastreio)
  const exigeDestino = tipo === 'SAIDA' || tipo === 'RETORNO'

  if (candidatas.length === 0) {
    if (de === null) return falha('status', 'Esta movimentação precisa de uma peça já no estoque.')
    return falha('status', mensagemTransicaoInvalida(tipo, de, { rastreio }))
  }

  let escolhida: RegraTransicao | undefined = candidatas[0]
  if (tipo === 'AJUSTE_INVENTARIO' && parametros.destino !== undefined) {
    // Falta leva a EXTRAVIADA e sobra a DISPONIVEL: o chamador diz o que espera, e a peça no estado
    // errado não cai na regra do outro sentido.
    escolhida = candidatas.find((r) => r.para === parametros.destino)
    if (escolhida === undefined) {
      const aceitos = candidatas.map((r) => ROTULO_STATUS[r.para]).join(' ou ')
      return falha(
        'destino',
        `Ajuste incompatível com a situação da peça: ela só aceita ${aceitos}.`,
      )
    }
  } else if (exigeDestino) {
    if (parametros.destino === undefined)
      return falha('destino', 'Escolha o destino da peça.', true)
    escolhida = candidatas.find((r) => r.para === parametros.destino)
    if (escolhida === undefined) {
      const aceitos = candidatas.map((r) => ROTULO_STATUS[r.para]).join(' ou ')
      return falha('destino', `Destino inválido para esta peça: use ${aceitos}.`)
    }
  }
  if (escolhida === undefined) return falha('status', 'Movimentação não prevista.')

  if (tipo === 'BAIXA') {
    const { motivoBaixa } = parametros
    if (motivoBaixa === undefined) return falha('motivoBaixa', 'Informe o motivo da baixa.', true)
    if (escolhida.de === 'EXTRAVIADA' && motivoBaixa !== 'EXTRAVIO') {
      return falha(
        'motivoBaixa',
        'Motivo da baixa: peça extraviada só pode ser baixada por extravio.',
      )
    }
    if (escolhida.de !== 'EXTRAVIADA' && motivoBaixa === 'EXTRAVIO') {
      return falha(
        'motivoBaixa',
        'Motivo da baixa: extravio vale só para peça já dada como extraviada.',
      )
    }
  }

  const condicao = destinoDaCondicao(tipo, de, escolhida, parametros, rastreio)
  if (!condicao.ok) return condicao.resultado

  let localId: string | null = null
  if (statusTemLocal(escolhida.para)) {
    if (escolhida.local === 'mantem') {
      localId = de?.localId ?? null
      if (localId === null) return falha('status', 'A peça está sem local registrado.')
    } else {
      const { localParaId } = parametros
      if (localParaId === undefined || localParaId === null) {
        return falha('localParaId', 'Escolha o local de destino.', true)
      }
      if (escolhida.local === 'troca' && localParaId === de?.localId) {
        return falha('localParaId', 'Local de destino: a peça já está neste local. Escolha outro.')
      }
      localId = localParaId
    }
  }

  const unitario = rastreio === 'UNITARIO'
  return {
    ok: true,
    para: { condicao: condicao.condicao, status: escolhida.para, localId },
    contaUso: escolhida.contaUso && unitario,
    gravaAvaliacao: unitario && (tipo === 'MUDANCA_CONDICAO' || tipo === 'RESTAURACAO'),
  }
}
