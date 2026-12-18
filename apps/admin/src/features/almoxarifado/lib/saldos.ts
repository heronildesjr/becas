import {
  ROTULO_CONDICAO,
  ROTULO_STATUS,
  type AlvoSaldo,
  type Condicao,
  type LocalRef,
  type PapelEquipe,
  type SaldoDetalhe,
  type StatusFora,
  type VarianteDoEstoque,
} from '@becas/shared'
import { acoesDoEstado, type AcaoUnidade } from './acoes-unidade'
import type { AlvoMovimento } from './formulario-movimento'
import { pluralizar } from './rotulos'

/** Um balde de peças por quantidade: mesma variante, condição e lugar (local, ou o status fora do almoxarifado). */
export interface Balde {
  variante: VarianteDoEstoque
  condicao: Condicao
  /** `DISPONIVEL` no almoxarifado; fora dele, o status que explica onde as peças estão. */
  status: 'DISPONIVEL' | StatusFora
  local: LocalRef | null
  qtd: number
}

const STATUS_FORA_ACEITOS: readonly string[] = ['EM_USO', 'HIGIENIZACAO', 'MANUTENCAO']

function statusFora(status: string): StatusFora | null {
  return status === 'EM_USO' || status === 'HIGIENIZACAO' || status === 'MANUTENCAO' ? status : null
}

/** As linhas "no almoxarifado" e "fora" do detalhe, na ordem em que a API as devolve. */
export function baldesDoDetalhe(detalhe: SaldoDetalhe): { dentro: Balde[]; fora: Balde[] } {
  const dentro = detalhe.emEstoque.map<Balde>((l) => ({
    variante: detalhe.variante,
    condicao: l.condicao,
    status: 'DISPONIVEL',
    local: l.local,
    qtd: l.qtd,
  }))
  const fora = detalhe.fora.flatMap<Balde>((l) => {
    const status = statusFora(l.status)
    if (status === null || !STATUS_FORA_ACEITOS.includes(status)) return []
    return [{ variante: detalhe.variante, condicao: l.condicao, status, local: null, qtd: l.qtd }]
  })
  return { dentro, fora }
}

/** Onde o balde está, em palavras: o caminho do local ou o status. */
export function ondeEstaOBalde(b: Pick<Balde, 'status' | 'local'>): string {
  return b.local?.caminho ?? ROTULO_STATUS[b.status]
}

/** O balde como alvo de um movimento: a quantidade começa em 1 e o formulário a ajusta até `maxQtd`. */
export function alvoDoBalde(b: Balde): AlvoMovimento {
  const saldo: AlvoSaldo = {
    varianteId: b.variante.id,
    condicao: b.condicao,
    statusDe: b.status,
    localDeId: b.status === 'DISPONIVEL' ? (b.local?.id ?? null) : null,
    qtd: 1,
  }
  return {
    rotulo: b.variante.rotulo,
    descricao: `${pluralizar(b.qtd, 'peça', 'peças')} · ${ROTULO_CONDICAO[b.condicao]} · ${ondeEstaOBalde(b)}`,
    rastreio: 'QUANTIDADE',
    unidades: [],
    saldos: [saldo],
    estado: { condicao: b.condicao, status: b.status, localId: b.local?.id ?? null },
    reavaliacaoPendente: false,
    maxQtd: b.qtd,
  }
}

/** O que o balde aceita, por papel: as mesmas regras da peça por unidade, no modo por quantidade. */
export function acoesDoBalde(b: Balde, papel: PapelEquipe | undefined): AcaoUnidade[] {
  return acoesDoEstado(
    { condicao: b.condicao, status: b.status, localId: b.local?.id ?? null },
    'QUANTIDADE',
    false,
    papel,
  )
}

/** Chave estável de um balde, para `key` de lista e para remontar o diálogo certo. */
export function chaveDoBalde(b: Balde): string {
  return [b.variante.id, b.condicao, b.status, b.local?.id ?? 'sem-local'].join('/')
}

/** As condições com peças, em texto curto ("3 novas, 5 usadas"), para a coluna resumo da lista. */
export function condicoesComPecas(
  porCondicao: Readonly<Partial<Record<Condicao, number>>>,
  ordem: readonly Condicao[],
): { condicao: Condicao; qtd: number }[] {
  return ordem.flatMap((condicao) => {
    const qtd = porCondicao[condicao] ?? 0
    return qtd > 0 ? [{ condicao, qtd }] : []
  })
}
