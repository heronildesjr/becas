import { ROTULO_CONDICAO, ROTULO_REGRA_COR, type Condicao, type RegraCor } from './enums'
import { condicaoMinimaEfetiva } from './condicao'

export interface ItemComposicao {
  tipoNome: string
  modeloNome: string | null
  qtd: number
  obrigatorio: boolean
  regraCor: RegraCor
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

function linha(item: ItemComposicao): LinhaComposicao {
  const efetiva = condicaoMinimaEfetiva(item.condicaoMin, item.condicaoMinTipo)
  const herdada = item.condicaoMin === null ? ' (padrão do tipo)' : ''
  return {
    titulo: `${item.qtd} × ${item.tipoNome}`,
    detalhes: [
      item.modeloNome ?? 'Qualquer modelo',
      `Cor ${ROTULO_REGRA_COR[item.regraCor].toLowerCase()}`,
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
