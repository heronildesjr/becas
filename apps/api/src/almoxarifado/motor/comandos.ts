import type {
  AlvoSaldo,
  Condicao,
  MotivoBaixa,
  ParametrosMovimento,
  Rastreio,
  TipoMovimentoManual,
} from '@becas/shared'
import type { Prisma } from '../../generated/prisma/client'

/** Uma linha do lote a entrar no estoque. O `LotesService` monta, o motor confere e grava. */
export interface ItemDeEntrada {
  loteItemId: string
  varianteId: string
  /** Rastreio que o chamador viu ao montar o item; diferente do atual, a entrada é recusada (409). */
  rastreioEsperado: Rastreio
  condicao: Condicao
  localId: string
  qtd: number
  custoUnit: number | null
  /** `YYYY-MM-DD`: vira `Unidade.adquiridaEm`. */
  adquiridaEm: string
  /** Códigos que já estão nas peças (só acervo legado, só tipo unitário); nulo gera os códigos. */
  codigos: string[] | null
  /** Movimento de baixa que esta entrada corrige (só acervo legado). */
  corrigeBaixaId: string | null
}

/** Peça por quantidade que apareceu na contagem: entra no balde da condição e do local. */
export interface SobraDeSaldo {
  varianteId: string
  condicao: Condicao
  localParaId: string
  qtd: number
}

/** Unidade extraviada que reapareceu na contagem: volta ao local. */
export interface SobraDeUnidade {
  unidadeId: string
  localParaId: string
}

export type Comando =
  | { tipo: 'ENTRADA_COMPRA' | 'ENTRADA_LEGADO'; itens: ItemDeEntrada[] }
  | {
      tipo: TipoMovimentoManual
      unidades: string[]
      saldos: AlvoSaldo[]
      parametros: ParametrosMovimento
      motivo: string | null
      fotoIds: string[]
    }
  | {
      tipo: 'BAIXA'
      unidades: string[]
      saldos: AlvoSaldo[]
      motivoBaixa: MotivoBaixa
      motivo: string | null
      fotoIds: string[]
    }
  | {
      /** Sem rota na F2: a contagem de inventário chega na F3. Exige `contexto.origemRef`. */
      tipo: 'AJUSTE_INVENTARIO'
      faltas: { unidades: string[]; saldos: AlvoSaldo[] }
      sobras: { unidades: SobraDeUnidade[]; saldos: SobraDeSaldo[] }
    }

export interface Contexto {
  usuarioId: string
  /** Referência de origem do movimento (ajuste de inventário: `contagem:<id>`). */
  origemRef?: string
  /** Só o seed e os testes montam histórias com datas passadas; em uso normal vale o relógio do servidor. */
  em?: Date
  /** Transação já aberta pelo chamador: o motor roda dentro dela, sem nova tentativa. */
  tx?: Prisma.TransactionClient
}

export interface Resultado {
  operacaoId: string
  movimentos: number
  unidadesCriadas: { id: string; codigo: string }[]
}
