import { descreverComposicao, type Composicao, type Kit } from '@becas/shared'

/** Composição legível de um kit já gravado (coluna da lista, leitura e teste). */
export function descreverKit(kit: Pick<Kit, 'itens'>): Composicao {
  return descreverComposicao(
    kit.itens.map((item) => ({
      tipoNome: item.tipoPeca.nome,
      modeloNome: item.modelo?.nome ?? null,
      qtd: item.qtd,
      obrigatorio: item.obrigatorio,
      regraCor: item.regraCor,
      condicaoMin: item.condicaoMin,
      condicaoMinTipo: item.tipoPeca.condicaoMinLocacao,
    })),
  )
}
