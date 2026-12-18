import {
  ROTULO_STATUS,
  calcularTransicao,
  mensagemTransicaoInvalida,
  rotuloCaminho,
  caminhoDoLocal,
  type AlvoSaldo,
  type DetalheErro,
  type EstadoPeca,
  type MotivoBaixa,
  type ParametrosMovimento,
  type Rastreio,
  type StatusUnidade,
  type TipoMovimento,
} from '@becas/shared'
import { conflito, validacao } from '../../comum/erro-api'
import { ativoEfetivo, mapaDeNos, type LinhaLocal } from '../mapeadores'
import type { LinhaUnidade } from './carregar'

/** Falhas de uma operação: juntadas e lançadas de uma vez, para a resposta apontar cada peça. */
export class Falhas {
  private readonly lista: { status: 400 | 409; detalhe: DetalheErro }[] = []

  /** Referência que não existe, rastreio errado ou campo que falta. */
  invalido(path: string, message: string): void {
    this.adicionar(400, path, message)
  }

  /** Estado que não permite: transição, saldo, local inativo, código usado. */
  conflitante(path: string, message: string): void {
    this.adicionar(409, path, message)
  }

  private adicionar(status: 400 | 409, path: string, message: string): void {
    if (this.lista.some((f) => f.detalhe.path === path && f.detalhe.message === message)) return
    this.lista.push({ status, detalhe: { path, message } })
  }

  get vazia(): boolean {
    return this.lista.length === 0
  }

  /** Com os dois tipos de falha, o 400 vence. Nada é gravado: a transação é desfeita. */
  lancar(): never {
    const detalhes = this.lista.map((f) => f.detalhe)
    const tem400 = this.lista.some((f) => f.status === 400)
    const mensagem =
      detalhes.length === 1
        ? (detalhes[0]?.message ?? 'Operação inválida')
        : `${detalhes.length} problemas impedem a operação. Nada foi alterado.`
    throw tem400 ? validacao(mensagem, detalhes) : conflito(mensagem, detalhes)
  }
}

/** O que o movimento faz com uma peça (ou com um balde de peças por quantidade). */
export interface Passo {
  /** Início do path nos detalhes de erro: `unidades.2`, `saldos.0`, `itens.1`. */
  caminho: string
  tipo: TipoMovimento
  varianteId: string
  /** `unidades` ou `saldos`: de onde vem o alvo. */
  alvo: 'unidade' | 'saldo'
  unidadeId: string | null
  de: EstadoPeca | null
  para: EstadoPeca
  qtd: number
  contaUso: boolean
  gravaAvaliacao: boolean
  motivoBaixa: MotivoBaixa | null
}

export interface Pedido {
  tipo: TipoMovimento
  parametros: ParametrosMovimento
}

/** "Sala do acervo > Arara A" de um local, ou `null` se ele não existe. */
export function rotuloDoLocal(id: string, locais: ReadonlyMap<string, LinhaLocal>): string | null {
  if (!locais.has(id)) return null
  return rotuloCaminho(caminhoDoLocal(id, mapaDeNos([...locais.values()])))
}

/**
 * O local de destino existe e está ativo de verdade (ele e os ancestrais)? Registra a falha no campo
 * e devolve se está tudo certo.
 */
export function conferirLocalDeDestino(
  localId: string,
  locais: ReadonlyMap<string, LinhaLocal>,
  falhas: Falhas,
  path: string,
): boolean {
  const rotulo = rotuloDoLocal(localId, locais)
  if (rotulo === null) {
    falhas.invalido(path, 'Local de destino não encontrado.')
    return false
  }
  if (!ativoEfetivo(localId, locais)) {
    falhas.conflitante(path, `O local ${rotulo} está inativo. Escolha outro local.`)
    return false
  }
  return true
}

const PATH_DO_CAMPO = {
  status: null,
  condicao: 'condicaoPara',
  localParaId: 'localParaId',
  destino: 'destino',
  motivoBaixa: 'motivoBaixa',
} as const

/**
 * Aplica a tabela de transições do shared a uma peça e registra a falha, se houver.
 * `rotulo` identifica a peça na mensagem: o código da unidade ou o nome da variante.
 */
export function transicionar(
  pedido: Pedido,
  passo: Pick<Passo, 'caminho' | 'varianteId' | 'alvo' | 'unidadeId' | 'qtd'>,
  de: EstadoPeca | null,
  rastreio: Rastreio,
  rotulo: string,
  falhas: Falhas,
): Passo | null {
  const resultado = calcularTransicao(pedido.tipo, de, pedido.parametros, rastreio)
  if (!resultado.ok) {
    const mensagem =
      resultado.campo === 'status' && de !== null
        ? mensagemTransicaoInvalida(pedido.tipo, de, { codigo: rotulo, rastreio })
        : `${rotulo}: ${resultado.mensagem}`
    if (resultado.faltando) {
      // campo que nem veio no pedido: não depende da peça, o path é o do campo
      falhas.invalido(PATH_DO_CAMPO[resultado.campo] ?? passo.caminho, mensagem)
    } else {
      // a peça não aceita o pedido: o path é o da peça e a mensagem cita o campo
      falhas.conflitante(passo.caminho, mensagem)
    }
    return null
  }
  return {
    ...passo,
    tipo: pedido.tipo,
    de,
    para: resultado.para,
    contaUso: resultado.contaUso,
    gravaAvaliacao: resultado.gravaAvaliacao,
    motivoBaixa: pedido.parametros.motivoBaixa ?? null,
  }
}

export function estadoDaUnidade(linha: LinhaUnidade): EstadoPeca {
  return { condicao: linha.condicao, status: linha.status, localId: linha.localId }
}

/** Local de origem de um alvo de saldo: só o disponível tem local. */
export function estadoDoAlvoSaldo(alvo: AlvoSaldo): EstadoPeca {
  return { condicao: alvo.condicao, status: alvo.statusDe, localId: alvo.localDeId }
}

/** Junta alvos de saldo iguais (mesma variante, condição, status e local), somando a quantidade. */
export function somarAlvosIguais(
  alvos: readonly AlvoSaldo[],
): { alvo: AlvoSaldo; indice: number }[] {
  const porChave = new Map<string, { alvo: AlvoSaldo; indice: number }>()
  alvos.forEach((alvo, indice) => {
    const chave = [alvo.varianteId, alvo.condicao, alvo.statusDe, alvo.localDeId ?? ''].join('|')
    const existente = porChave.get(chave)
    if (existente === undefined) porChave.set(chave, { alvo: { ...alvo }, indice })
    else existente.alvo.qtd += alvo.qtd
  })
  return [...porChave.values()]
}

/** Por que o balde não tem peças suficientes: "Saldo insuficiente: há 4 em Arara A, o pedido é de 6." */
export function mensagemSaldoInsuficiente(
  disponivel: number,
  pedido: number,
  onde: { status: StatusUnidade; localId: string | null },
  locais: ReadonlyMap<string, LinhaLocal>,
): string {
  const lugar =
    onde.localId === null
      ? ROTULO_STATUS[onde.status].toLowerCase()
      : (rotuloDoLocal(onde.localId, locais) ?? 'local desconhecido')
  return `Saldo insuficiente: há ${disponivel} em ${lugar}, o pedido é de ${pedido}.`
}
