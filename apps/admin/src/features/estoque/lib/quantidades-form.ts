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

/**
 * O que foi digitado e ainda não foi salvo, por item da contagem. Vive fora do formulário: buscar,
 * trocar de página, adicionar grupo encontrado ou a recarga depois de salvar remontam o formulário
 * e não podem apagar o que foi digitado (F3-REV-10).
 */
export type Rascunho = ReadonlyMap<string, { linha: LinhaDeQuantidade; qtd: number | null }>

/** Valores iniciais do formulário: o rascunho de cada linha, ou o gravado. */
export function valoresComRascunho(
  linhas: readonly LinhaDeQuantidade[],
  rascunho: Rascunho,
): QuantidadesForm {
  return {
    valores: linhas.map((l) => {
      const digitado = rascunho.get(l.itemId)
      return { qtd: digitado === undefined ? l.gravada : digitado.qtd }
    }),
  }
}

/**
 * Junta ao rascunho os valores das linhas visíveis: o que difere do gravado fica, o que voltou ao
 * gravado sai. Devolve o mesmo objeto quando nada mudou (a tela não renderiza de novo).
 */
export function atualizarRascunho(
  rascunho: Rascunho,
  linhas: readonly LinhaDeQuantidade[],
  form: QuantidadesForm,
): Rascunho {
  const proximo = new Map(rascunho)
  let mudou = false
  linhas.forEach((linha, indice) => {
    const qtd = form.valores[indice]?.qtd ?? null
    const anterior = rascunho.get(linha.itemId)
    if (qtd === linha.gravada) {
      if (anterior !== undefined) {
        proximo.delete(linha.itemId)
        mudou = true
      }
      return
    }
    if (
      anterior === undefined ||
      anterior.qtd !== qtd ||
      anterior.linha.gravada !== linha.gravada
    ) {
      proximo.set(linha.itemId, { linha, qtd })
      mudou = true
    }
  })
  return mudou ? proximo : rascunho
}

/** O que o rascunho manda ao servidor, em todas as páginas e buscas. */
export function alteradasDoRascunho(rascunho: Rascunho): QuantidadeContada[] {
  const entradas = [...rascunho.values()]
  return quantidadesAlteradas(
    entradas.map((e) => e.linha),
    { valores: entradas.map((e) => ({ qtd: e.qtd })) },
  )
}

/** Tira do rascunho o que acabou de ser salvo. */
export function semOsSalvos(rascunho: Rascunho, salvos: readonly QuantidadeContada[]): Rascunho {
  const proximo = new Map(rascunho)
  for (const [itemId, { linha, qtd }] of rascunho) {
    const salvo = salvos.some(
      (s) =>
        s.varianteId === linha.varianteId &&
        s.condicao === linha.condicao &&
        s.localId === linha.localId &&
        s.qtdContada === qtd,
    )
    if (salvo) proximo.delete(itemId)
  }
  return proximo
}
