import { ROTULO_CONDICAO, ROTULO_REGRA_COR, type Condicao, type RegraCor } from './enums'
import { condicaoMinimaEfetiva } from './condicao'

export interface ItemComposicao {
  tipoNome: string
  modeloNome: string | null
  qtd: number
  obrigatorio: boolean
  regraCor: RegraCor
  /** Só em `FIXA`: a cor exigida (D-097). Nula ou ausente aceita qualquer cor. */
  corFixa?: string | null
  condicaoMin: Condicao | null
  condicaoMinTipo: Condicao
}

export interface LinhaComposicao {
  titulo: string
  detalhes: string[]
}

export interface Composicao {
  obrigatorios: LinhaComposicao[]
  opcionais: LinhaComposicao[]
  totalPecasObrigatorias: number
  resumo: string
}

function descreverCor(item: ItemComposicao): string {
  const cor = item.corFixa?.trim() ?? ''
  if (item.regraCor === 'FIXA' && cor !== '') return `Cor fixa: ${cor}`
  // sem cor escolhida, o painel soma peças de todas as cores como se fossem uma (F3-CATALOGO-01)
  if (item.regraCor === 'FIXA') return 'Cor fixa sem cor escolhida: o painel conta qualquer cor'
  return `Cor ${ROTULO_REGRA_COR[item.regraCor].toLowerCase()}`
}

function linha(item: ItemComposicao): LinhaComposicao {
  const efetiva = condicaoMinimaEfetiva(item.condicaoMin, item.condicaoMinTipo)
  const herdada = item.condicaoMin === null ? ' (padrão do tipo)' : ''
  return {
    titulo: `${item.qtd} × ${item.tipoNome}`,
    detalhes: [
      item.modeloNome ?? 'Qualquer modelo',
      descreverCor(item),
      `Condição mínima: ${ROTULO_CONDICAO[efetiva]}${herdada}`,
    ],
  }
}

function listaEmPortugues(nomes: string[]): string {
  if (nomes.length <= 1) return nomes[0] ?? ''
  return `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`
}

/** Descrição legível do kit (prévia do editor). */
export function descreverComposicao(itens: ItemComposicao[]): Composicao {
  const obrigatorios = itens.filter((i) => i.obrigatorio)
  const opcionais = itens.filter((i) => !i.obrigatorio)
  const nomesObrigatorios = [...new Set(obrigatorios.map((i) => i.tipoNome))]
  let resumo = listaEmPortugues(nomesObrigatorios)
  if (opcionais.length > 0) {
    const sufixo = `${opcionais.length} ${opcionais.length === 1 ? 'opcional' : 'opcionais'}`
    resumo = resumo === '' ? sufixo : `${resumo} + ${sufixo}`
  }
  return {
    obrigatorios: obrigatorios.map(linha),
    opcionais: opcionais.map(linha),
    totalPecasObrigatorias: obrigatorios.reduce((soma, i) => soma + i.qtd, 0),
    resumo,
  }
}
