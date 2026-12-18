import type { Condicao, ItemContagem, QuantidadeContada } from '@becas/shared'

/** Um grupo de peças por quantidade a contar: variante, condição e local. */
export interface LinhaDeQuantidade {
  itemId: string
  varianteId: string
  rotulo: string
  tipoPeca: string
  condicao: Condicao
  localId: string
  localCaminho: string
  /** O que está gravado no servidor (nulo: ainda não contado). */
  gravada: number | null
  /** Só fora da cega. */
  qtdSistema?: number
}

/** As linhas da aba "Por quantidade": só itens sem unidade e com local (todo grupo tem). */
export function linhasDeQuantidade(itens: readonly ItemContagem[]): LinhaDeQuantidade[] {
  const linhas: LinhaDeQuantidade[] = []
  for (const item of itens) {
    const local = item.local ?? item.localContado
    if (item.unidade !== null || !local) continue
    linhas.push({
      itemId: item.id,
      varianteId: item.variante.id,
      rotulo: item.variante.rotulo,
      tipoPeca: item.variante.tipoPeca.nome,
      condicao: item.condicao,
      localId: local.id,
      localCaminho: local.caminho,
      gravada: item.qtdContada,
      ...(item.qtdSistema === undefined ? {} : { qtdSistema: item.qtdSistema }),
    })
  }
  return linhas
}

/** Valores do formulário: um número (ou vazio) por linha, na ordem das linhas. */
export interface QuantidadesForm {
  valores: { qtd: number | null }[]
}

export function valoresIniciais(linhas: readonly LinhaDeQuantidade[]): QuantidadesForm {
  return { valores: linhas.map((l) => ({ qtd: l.gravada })) }
}

/**
 * O que mudou e vai para o servidor. Campo vazio não "desconta" (a API não aceita): fica como
 * está. Valor inválido (negativo, fracionário) não entra: a validação do campo avisa antes.
 */
export function quantidadesAlteradas(
  linhas: readonly LinhaDeQuantidade[],
  form: QuantidadesForm,
): QuantidadeContada[] {
  const alteradas: QuantidadeContada[] = []
  linhas.forEach((linha, indice) => {
    const qtd = form.valores[indice]?.qtd
    if (qtd === null || qtd === undefined || !Number.isInteger(qtd) || qtd < 0) return
    if (qtd === linha.gravada) return
    alteradas.push({
      varianteId: linha.varianteId,
      condicao: linha.condicao,
      localId: linha.localId,
      qtdContada: qtd,
    })
  })
  return alteradas
}

/** Grupos ainda sem número no servidor: o que o encerramento vai perguntar. */
export function naoContadas(linhas: readonly LinhaDeQuantidade[]): LinhaDeQuantidade[] {
  return linhas.filter((l) => l.gravada === null)
}
