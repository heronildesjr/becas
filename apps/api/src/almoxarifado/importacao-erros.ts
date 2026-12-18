import type { DetalheErro } from '@becas/shared'

/** Coluna do CSV de onde vem cada campo do item do lote. */
const COLUNA_DO_CAMPO: Readonly<Record<string, string>> = {
  varianteId: 'modelo',
  condicao: 'condicao',
  localId: 'local',
  qtd: 'quantidade',
  custoUnit: 'custo',
  codigos: 'codigo',
}

const MAX_DETALHES = 200

/**
 * Traduz os paths do lote (`itens.N.campo`, `itens.N.codigos.M`) para as linhas do arquivo
 * (`linhas.<n>.<coluna>`). `linhasPorItem[N]` são as linhas do arquivo que formaram o item N, na
 * ordem em que entraram (a M-ésima é a do M-ésimo código). O que não é de um item segue com o path original
 * (só o 409 "já importado" usa `arquivo`).
 */
export function traduzirDetalhesDoLote(
  detalhes: readonly DetalheErro[],
  linhasPorItem: readonly (readonly number[])[],
): DetalheErro[] {
  const saida: DetalheErro[] = []
  const vistos = new Set<string>()
  const acrescentar = (path: string, message: string): void => {
    const chave = `${path}|${message}`
    if (vistos.has(chave)) return
    vistos.add(chave)
    saida.push({ path, message })
  }
  for (const detalhe of detalhes) {
    const partes = detalhe.path.split('.')
    const linhasDoItem = partes[0] === 'itens' ? linhasPorItem[Number(partes[1])] : undefined
    if (linhasDoItem === undefined || linhasDoItem.length === 0) {
      acrescentar(detalhe.path, detalhe.message)
      continue
    }
    const campo = partes[2]
    const coluna = campo === undefined ? undefined : COLUNA_DO_CAMPO[campo]
    if (coluna === undefined) {
      for (const linha of linhasDoItem) acrescentar(`linhas.${linha}.modelo`, detalhe.message)
      continue
    }
    const indiceDoCodigo = campo === 'codigos' && partes[3] !== undefined ? Number(partes[3]) : null
    const alvo =
      indiceDoCodigo === null ? linhasDoItem : [linhasDoItem[indiceDoCodigo] ?? linhasDoItem[0]]
    for (const linha of alvo) acrescentar(`linhas.${linha}.${coluna}`, detalhe.message)
  }
  return saida.slice(0, MAX_DETALHES)
}
