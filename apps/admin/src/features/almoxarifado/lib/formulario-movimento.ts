import { z } from 'zod'
import {
  TIPOS_COM_FOTO,
  TRANSICOES,
  baixarSchema,
  condicoesParaMudanca,
  condicoesParaRestauracao,
  motivoBaixaSchema,
  movimentarSchema,
  type AlvoSaldo,
  type BaixarInput,
  type Condicao,
  type EstadoPeca,
  type Local,
  type MotivoBaixa,
  type MovimentarInput,
  type Rastreio,
  type StatusUnidade,
  type TipoMovimentoManual,
} from '@becas/shared'

/** O que a tela oferece: os dez movimentos manuais e a baixa (que tem rota e papel próprios). */
export type TipoDeAcao = TipoMovimentoManual | 'BAIXA'

export const ROTULO_ACAO: Record<TipoDeAcao, string> = {
  SAIDA: 'Dar saída',
  RETORNO: 'Registrar retorno',
  TRANSFERENCIA_LOCAL: 'Transferir',
  MUDANCA_CONDICAO: 'Mudar condição',
  RESTAURACAO: 'Restaurar',
  ENVIO_HIGIENIZACAO: 'Enviar para higienização',
  RETORNO_HIGIENIZACAO: 'Voltar da higienização',
  ENVIO_MANUTENCAO: 'Enviar para manutenção',
  RETORNO_MANUTENCAO: 'Voltar da manutenção',
  EXTRAVIO: 'Registrar extravio',
  BAIXA: 'Baixar',
}

export const ROTULO_DESTINO_SAIDA = {
  SEPARADA: 'Separar a peça (sai do local, ainda não foi usada)',
  EM_USO: 'Dar saída para uso',
} as const

export const ROTULO_DESTINO_RETORNO = {
  HIGIENIZACAO: 'Vai para higienização',
  DISPONIVEL: 'Volta direto ao local',
} as const

/** A peça (ou o balde de saldo) a que a operação se aplica, com o estado de que as regras dependem. */
export interface AlvoMovimento {
  /** Como a peça aparece na tela: "B0000018" ou "12 peças". */
  rotulo: string
  /** Complemento do rótulo ("Beca tradicional M Preto"). */
  descricao?: string
  rastreio: Rastreio
  unidades: string[]
  saldos: AlvoSaldo[]
  /** Estado de uma peça de referência (a da ficha; no lote, a primeira). */
  estado: EstadoPeca
  /** A peça está na fila de reavaliação (permite "Manter a condição atual"). */
  reavaliacaoPendente: boolean
  /** Peças por quantidade: o tamanho do balde. Com ele, o formulário pede "Quantidade" (1 até o máximo). */
  maxQtd?: number
}

function destinosPossiveis(
  tipo: 'SAIDA' | 'RETORNO',
  status: StatusUnidade,
  rastreio: Rastreio,
): StatusUnidade[] {
  return TRANSICOES.filter(
    (r) => r.tipo === tipo && r.de === status && r.modos.includes(rastreio),
  ).map((r) => r.para)
}

export function destinosDeSaida(
  status: StatusUnidade,
  rastreio: Rastreio,
): ('SEPARADA' | 'EM_USO')[] {
  return destinosPossiveis('SAIDA', status, rastreio).flatMap((d) =>
    d === 'SEPARADA' || d === 'EM_USO' ? [d] : [],
  )
}

export function destinosDeRetorno(
  status: StatusUnidade,
  rastreio: Rastreio,
): ('HIGIENIZACAO' | 'DISPONIVEL')[] {
  return destinosPossiveis('RETORNO', status, rastreio).flatMap((d) =>
    d === 'HIGIENIZACAO' || d === 'DISPONIVEL' ? [d] : [],
  )
}

/**
 * Condições que o seletor oferece. Mudança: as piores que a atual; a mesma só quando a peça está na
 * fila de reavaliação (aí vira "manter a condição atual"). Restauração: as melhores, nunca Nova.
 */
export function opcoesDeCondicao(
  tipo: 'MUDANCA_CONDICAO' | 'RESTAURACAO',
  alvo: Pick<AlvoMovimento, 'estado' | 'rastreio' | 'reavaliacaoPendente'>,
): Condicao[] {
  const atual = alvo.estado.condicao
  if (tipo === 'RESTAURACAO') return condicoesParaRestauracao(atual)
  return condicoesParaMudanca(atual, alvo.rastreio).filter(
    (c) => c !== atual || (alvo.rastreio === 'UNITARIO' && alvo.reavaliacaoPendente),
  )
}

/** Motivo obrigatório: manutenção, restauração e extravio sempre; mudança de condição quando a condição muda. */
export function exigeMotivo(
  tipo: TipoDeAcao,
  contexto: { condicaoPara?: string; condicaoAtual?: Condicao } = {},
): boolean {
  if (tipo === 'ENVIO_MANUTENCAO' || tipo === 'RESTAURACAO' || tipo === 'EXTRAVIO') return true
  if (tipo === 'MUDANCA_CONDICAO') {
    return contexto.condicaoPara !== undefined && contexto.condicaoPara !== contexto.condicaoAtual
  }
  return false
}

export function exigeLocal(tipo: TipoDeAcao, destino?: string): boolean {
  if (
    tipo === 'TRANSFERENCIA_LOCAL' ||
    tipo === 'RETORNO_HIGIENIZACAO' ||
    tipo === 'RETORNO_MANUTENCAO'
  ) {
    return true
  }
  return tipo === 'RETORNO' && destino === 'DISPONIVEL'
}

export function aceitaFotos(tipo: TipoDeAcao): boolean {
  return TIPOS_COM_FOTO.some((t) => t === tipo)
}

/** Motivos da baixa: peça extraviada só por extravio; as demais, todos menos extravio. */
export function motivosDeBaixa(status: StatusUnidade): MotivoBaixa[] {
  const todos = motivoBaixaSchema.options
  return status === 'EXTRAVIADA'
    ? todos.filter((m) => m === 'EXTRAVIO')
    : todos.filter((m) => m !== 'EXTRAVIO')
}

/** Locais para onde a peça pode ir: ativos de verdade e diferentes do atual. */
export function locaisParaTransferir(
  locais: readonly Local[],
  localAtualId: string | null,
): Local[] {
  return locais.filter((l) => l.ativoEfetivo && l.id !== localAtualId)
}

export interface MovimentoFormInput {
  destino: string
  localParaId: string
  condicaoPara: string
  motivo: string
  motivoBaixa: string
  /** Só em balde de saldo: quantas peças do balde entram na operação (`null` é campo vazio). */
  qtd?: number | null
}

export function valoresIniciaisDoMovimento(
  tipo: TipoDeAcao,
  alvo: AlvoMovimento,
): MovimentoFormInput {
  let destino = ''
  if (tipo === 'SAIDA') destino = destinosDeSaida(alvo.estado.status, alvo.rastreio)[0] ?? ''
  if (tipo === 'RETORNO') destino = destinosDeRetorno(alvo.estado.status, alvo.rastreio)[0] ?? ''
  const condicoes =
    tipo === 'MUDANCA_CONDICAO' || tipo === 'RESTAURACAO' ? opcoesDeCondicao(tipo, alvo) : []
  return {
    destino,
    localParaId: '',
    // Mudança de condição começa na condição atual quando ela é uma das ofertas (manter), senão sem escolha.
    condicaoPara: condicoes.length === 1 ? (condicoes[0] ?? '') : '',
    motivo: '',
    motivoBaixa: tipo === 'BAIXA' ? (motivosDeBaixa(alvo.estado.status)[0] ?? '') : '',
    ...(alvo.maxQtd === undefined ? {} : { qtd: 1 }),
  }
}

const motivoNormalizado = (texto: string): string => texto.replace(/\s+/g, ' ').trim()

/**
 * Regras do formulário de um movimento, na tela: o que o shared também confere na API, dito antes
 * do envio e no campo certo. A API continua sendo a palavra final (409 com o motivo).
 */
export function schemaDoMovimento(tipo: TipoDeAcao, alvo: AlvoMovimento) {
  return z
    .object({
      destino: z.string(),
      localParaId: z.string(),
      condicaoPara: z.string(),
      motivo: z.string().max(500, { error: 'O motivo deve ter no máximo 500 caracteres' }),
      motivoBaixa: z.string(),
      qtd: z.number().nullable().optional(),
    })
    .superRefine((dados, ctx) => {
      const adicionar = (path: keyof MovimentoFormInput, message: string) =>
        ctx.addIssue({ code: 'custom', message, path: [path] })
      if (alvo.maxQtd !== undefined) {
        const qtd = dados.qtd
        if (qtd === null || qtd === undefined || Number.isNaN(qtd)) {
          adicionar('qtd', 'Informe a quantidade')
        } else if (!Number.isInteger(qtd) || qtd < 1) {
          adicionar('qtd', 'A quantidade deve ser um número inteiro, de 1 para cima')
        } else if (qtd > alvo.maxQtd) {
          adicionar('qtd', `Só há ${alvo.maxQtd} ${alvo.maxQtd === 1 ? 'peça' : 'peças'} aqui`)
        }
      }
      if (tipo === 'SAIDA' || tipo === 'RETORNO') {
        const aceitos: readonly string[] =
          tipo === 'SAIDA'
            ? destinosDeSaida(alvo.estado.status, alvo.rastreio)
            : destinosDeRetorno(alvo.estado.status, alvo.rastreio)
        if (!aceitos.includes(dados.destino)) adicionar('destino', 'Escolha o destino')
      }
      if (exigeLocal(tipo, dados.destino)) {
        if (dados.localParaId === '') adicionar('localParaId', 'Escolha o local')
        else if (tipo === 'TRANSFERENCIA_LOCAL' && dados.localParaId === alvo.estado.localId) {
          adicionar('localParaId', 'A peça já está neste local. Escolha outro.')
        }
      }
      if (tipo === 'MUDANCA_CONDICAO' || tipo === 'RESTAURACAO') {
        const aceitas: readonly string[] = opcoesDeCondicao(tipo, alvo)
        if (!aceitas.includes(dados.condicaoPara)) adicionar('condicaoPara', 'Escolha a condição')
      }
      if (tipo === 'BAIXA') {
        const aceitos: readonly string[] = motivosDeBaixa(alvo.estado.status)
        if (!aceitos.includes(dados.motivoBaixa))
          adicionar('motivoBaixa', 'Escolha o motivo da baixa')
      }
      const motivo = motivoNormalizado(dados.motivo)
      const obrigatorio = exigeMotivo(tipo, {
        condicaoPara: dados.condicaoPara,
        condicaoAtual: alvo.estado.condicao,
      })
      if (obrigatorio && motivo.length < 3) {
        adicionar('motivo', 'Informe o motivo (pelo menos 3 caracteres)')
      } else if (motivo !== '' && motivo.length < 3) {
        adicionar('motivo', 'O motivo deve ter pelo menos 3 caracteres')
      }
    })
}

type Alvos = Pick<AlvoMovimento, 'unidades' | 'saldos'>

/** O balde de saldo com a quantidade escolhida no formulário (a tela opera um balde por vez). */
function saldosComQuantidade(saldos: AlvoSaldo[], qtd: number | null | undefined): AlvoSaldo[] {
  if (qtd === null || qtd === undefined || saldos.length !== 1) return saldos
  return saldos.map((s) => ({ ...s, qtd }))
}

/**
 * Corpo do `POST /movimentos` montado a partir do formulário e conferido pelo schema do shared.
 * Devolve `null` se o formulário não formar um movimento válido (a tela já barrou antes).
 */
export function montarMovimento(
  tipo: TipoMovimentoManual,
  alvos: Alvos,
  dados: MovimentoFormInput,
  fotoIds: readonly string[],
): MovimentarInput | null {
  const motivo = motivoNormalizado(dados.motivo)
  const base = {
    tipo,
    unidades: alvos.unidades,
    saldos: saldosComQuantidade(alvos.saldos, dados.qtd),
  }
  const comFotos = aceitaFotos(tipo) ? { fotoIds: [...fotoIds] } : {}
  const doTipo: Record<TipoMovimentoManual, object> = {
    SAIDA: { destino: dados.destino, motivo: motivo === '' ? null : motivo },
    RETORNO: {
      destino: dados.destino,
      localParaId: dados.destino === 'DISPONIVEL' ? dados.localParaId : null,
      motivo: motivo === '' ? null : motivo,
    },
    TRANSFERENCIA_LOCAL: { localParaId: dados.localParaId },
    MUDANCA_CONDICAO: { condicaoPara: dados.condicaoPara, motivo: motivo === '' ? null : motivo },
    RESTAURACAO: { condicaoPara: dados.condicaoPara, motivo },
    ENVIO_HIGIENIZACAO: { motivo: motivo === '' ? null : motivo },
    RETORNO_HIGIENIZACAO: { localParaId: dados.localParaId, motivo: motivo === '' ? null : motivo },
    ENVIO_MANUTENCAO: { motivo },
    RETORNO_MANUTENCAO: { localParaId: dados.localParaId, motivo: motivo === '' ? null : motivo },
    EXTRAVIO: { motivo },
  }
  const resultado = movimentarSchema.safeParse({ ...base, ...doTipo[tipo], ...comFotos })
  return resultado.success ? resultado.data : null
}

/** Corpo do `POST /baixas`, conferido pelo schema do shared. */
export function montarBaixa(
  alvos: Alvos,
  dados: MovimentoFormInput,
  fotoIds: readonly string[],
): BaixarInput | null {
  const motivo = motivoNormalizado(dados.motivo)
  const resultado = baixarSchema.safeParse({
    unidades: alvos.unidades,
    saldos: saldosComQuantidade(alvos.saldos, dados.qtd),
    motivoBaixa: dados.motivoBaixa,
    motivo: motivo === '' ? null : motivo,
    fotoIds: [...fotoIds],
  })
  return resultado.success ? resultado.data : null
}
