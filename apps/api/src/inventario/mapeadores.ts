import {
  ROTULO_STATUS_CONTAGEM,
  caminhoDoLocal,
  rotuloCaminho,
  type ItemClassificado,
  type ItemContagem,
  type StatusContagem,
} from '@becas/shared'
import { conflito } from '../comum/erro-api'
import type { Prisma } from '../generated/prisma/client'
import {
  SELECAO_VARIANTE_DO_ESTOQUE,
  mapaDeNos,
  varianteDoEstoque,
  type LinhaLocal,
} from '../almoxarifado/mapeadores'

const USUARIO_REF = { select: { id: true, nome: true } } as const

export const SELECAO_CONTAGEM = {
  id: true,
  numero: true,
  status: true,
  localId: true,
  tipoPecaId: true,
  cega: true,
  obs: true,
  seqAbertura: true,
  abertaEm: true,
  encerradaEm: true,
  aprovadaEm: true,
  canceladaEm: true,
  motivoCancelamento: true,
  operacaoAjusteId: true,
  abertaPor: USUARIO_REF,
  aprovadaPor: USUARIO_REF,
  canceladaPor: USUARIO_REF,
  tipoPeca: { select: { id: true, nome: true } },
} as const satisfies Prisma.ContagemSelect

export type LinhaContagem = Prisma.ContagemGetPayload<{ select: typeof SELECAO_CONTAGEM }>

export const SELECAO_ITEM = {
  id: true,
  origem: true,
  varianteId: true,
  unidadeId: true,
  condicao: true,
  localId: true,
  localContadoId: true,
  qtdSistema: true,
  qtdContada: true,
  seqContagem: true,
  contadoEm: true,
  zeradoNoEncerramento: true,
  qtdSistemaFinal: true,
  divergencia: true,
  situacao: true,
  texto: true,
  contadoPor: USUARIO_REF,
  unidade: { select: { id: true, codigo: true } },
  variante: { select: SELECAO_VARIANTE_DO_ESTOQUE },
} as const satisfies Prisma.ContagemItemSelect

export type LinhaItem = Prisma.ContagemItemGetPayload<{ select: typeof SELECAO_ITEM }>

/** Na contagem aberta e cega o servidor esconde os números do sistema (D-092). */
export function ehCegaAberta(contagem: { status: StatusContagem; cega: boolean }): boolean {
  return contagem.status === 'ABERTA' && contagem.cega
}

/** Caminhos ("Sala do acervo > Arara A") de todos os locais. */
export function caminhos(locais: readonly LinhaLocal[]): (id: string | null) => {
  id: string
  caminho: string
} | null {
  const nos = mapaDeNos(locais)
  return (id) => (id === null ? null : { id, caminho: rotuloCaminho(caminhoDoLocal(id, nos)) })
}

/**
 * O item no formato da API. `classificado` nulo omite a situação (cega aberta, cancelada, item
 * ainda não contado) e deixa `qtdSistema` no valor do retrato. Na cega aberta (D-092) somem os números do sistema e, nas unidades, também
 * `origem` e `local` (o do retrato): os dois diriam se a peça lida era esperada e onde o sistema
 * a tinha (F3-REV-04). O balde mantém o local, que é parte da chave do que se conta.
 */
export function itemParaApi(
  linha: LinhaItem,
  local: ReturnType<typeof caminhos>,
  cegaAberta: boolean,
  classificado:
    | (Pick<ItemClassificado, 'situacao' | 'divergencia' | 'texto'> & {
        qtdSistemaFinal: number | null
      })
    | null,
): ItemContagem {
  const escondeRetrato = cegaAberta && linha.unidadeId !== null
  return {
    id: linha.id,
    ...(escondeRetrato ? {} : { origem: linha.origem }),
    rastreio: linha.variante.modelo.tipoPeca.rastreio,
    variante: varianteDoEstoque(linha.variante),
    unidade: linha.unidade,
    condicao: linha.condicao,
    ...(escondeRetrato ? {} : { local: local(linha.localId) }),
    localContado: local(linha.localContadoId),
    // com situação, o número contra o qual a divergência foi calculada (o de agora, ou o gravado
    // na aprovação); sem ela, o do retrato (F3-INVENTARIO-02)
    ...(cegaAberta ? {} : { qtdSistema: classificado?.qtdSistemaFinal ?? linha.qtdSistema }),
    qtdContada: linha.qtdContada,
    // o zero posto ao encerrar não foi contado por ninguém: quem encerrou não "contou" a falta
    // (F3-EXPORTAR-03)
    contadoEm: linha.zeradoNoEncerramento ? null : (linha.contadoEm?.toISOString() ?? null),
    contadoPor: linha.zeradoNoEncerramento ? null : linha.contadoPor,
    ...(classificado === null
      ? {}
      : {
          situacao: classificado.situacao,
          divergencia: classificado.divergencia,
          texto: classificado.texto,
        }),
  }
}

type Acao = 'contar' | 'encerrar' | 'reabrir' | 'aprovar' | 'cancelar'

const DICA: Record<StatusContagem, Partial<Record<Acao, string>>> = {
  ABERTA: { reabrir: 'ela já está aberta', aprovar: 'encerre antes de aprovar' },
  EM_REVISAO: { contar: 'reabra para contar de novo', encerrar: 'ela já foi encerrada' },
  APROVADA: {},
  CANCELADA: {},
}

/** 409 em `status` para ação fora da tabela de estados (§2.2). */
export function erroDeStatus(contagem: { numero: number; status: StatusContagem }, acao: Acao) {
  const rotulo = ROTULO_STATUS_CONTAGEM[contagem.status].toLowerCase()
  const dica =
    DICA[contagem.status][acao] ??
    (contagem.status === 'APROVADA' || contagem.status === 'CANCELADA'
      ? 'não pode mais mudar'
      : 'a ação não vale neste estado')
  const mensagem = `A contagem ${contagem.numero} está ${rotulo}: ${dica}.`
  return conflito(mensagem, [{ path: 'status', message: mensagem }])
}
