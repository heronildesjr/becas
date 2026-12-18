import type { LinhaPrevia } from '@becas/shared'

const ROTULO_COLUNA: Readonly<Record<string, string>> = {
  tipo: 'Tipo de peça',
  modelo: 'Modelo',
  tamanho: 'Tamanho',
  cor: 'Cor',
  condicao: 'Condição',
  quantidade: 'Quantidade',
  codigo: 'Código',
  local: 'Local',
  custo: 'Custo',
}

/** Nome da coluna como a pessoa o lê na planilha, sem a chave técnica. */
export function rotuloDaColuna(coluna: string): string {
  return ROTULO_COLUNA[coluna] ?? coluna
}

type LinhaComErros = Pick<LinhaPrevia, 'numero' | 'situacao' | 'erros'>

export interface GrupoDeErro {
  coluna: string
  rotulo: string
  mensagem: string
  linhas: number[]
}

/** Junta os erros repetidos (mesma coluna e mesma mensagem) na ordem em que aparecem. */
export function agruparErros(linhas: readonly LinhaComErros[]): GrupoDeErro[] {
  const grupos = new Map<string, GrupoDeErro>()
  for (const linha of linhas) {
    if (linha.situacao !== 'erro') continue
    for (const erro of linha.erros) {
      const chave = `${erro.coluna}\u0000${erro.mensagem}`
      const grupo = grupos.get(chave)
      if (grupo) grupo.linhas.push(linha.numero)
      else
        grupos.set(chave, {
          coluna: erro.coluna,
          rotulo: rotuloDaColuna(erro.coluna),
          mensagem: erro.mensagem,
          linhas: [linha.numero],
        })
    }
  }
  return [...grupos.values()]
}

/** "Linha 3" ou "80 linhas: 3, 5, 9 e mais 77". */
export function descreverLinhas(linhas: readonly number[], mostrar = 6): string {
  if (linhas.length === 1) return `Linha ${linhas[0]}`
  const primeiras = linhas.slice(0, mostrar).join(', ')
  const resto = linhas.length - mostrar
  return `${linhas.length} linhas: ${primeiras}${resto > 0 ? ` e mais ${resto}` : ''}`
}

function celula(valor: string): string {
  const seguro = /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor
  return `"${seguro.replaceAll('"', '""')}"`
}

/** CSV dos erros (uma linha por erro) para a pessoa corrigir a planilha; separador `;` como o modelo. */
export function csvDeErros(linhas: readonly LinhaComErros[]): string {
  const saida = ['Linha;Coluna;Problema']
  for (const linha of linhas) {
    if (linha.situacao !== 'erro') continue
    for (const erro of linha.erros)
      saida.push(
        [String(linha.numero), celula(rotuloDaColuna(erro.coluna)), celula(erro.mensagem)].join(
          ';',
        ),
      )
  }
  return saida.join('\r\n') + '\r\n'
}
