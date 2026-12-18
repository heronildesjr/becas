import { gerarCsv, ROTULO_RECORTE, type Recorte, type ResultadoRecorte } from '@becas/shared'
import { linhasDosItens } from './apresentacao-montaveis'

/**
 * Colunas de cada bloco do painel para o `gerarCsv` (D-100). O CSV sai no navegador, com os
 * dados já carregados na tela: sem nova rota.
 */

/** Montáveis do kit escolhido: uma linha por item, com o kit, a cor e o recorte repetidos. */
export function csvMontaveis(
  kit: string,
  cor: string | null,
  recorte: Recorte,
  resultado: ResultadoRecorte,
): string {
  const contexto = [kit, cor, ROTULO_RECORTE[recorte]] as const
  const linhasItens = linhasDosItens(resultado).map((l) => [
    ...contexto,
    l.rotulo,
    l.obrigatorio ? 'Obrigatório' : 'Opcional',
    l.qtdPorKit,
    l.aptas,
    l.kits,
    l.sobra,
    l.gargalo ? 'Sim' : 'Não',
  ])
  return gerarCsv(
    [
      { titulo: 'Kit', tipo: 'texto' },
      { titulo: 'Cor', tipo: 'texto' },
      { titulo: 'Recorte', tipo: 'texto' },
      { titulo: 'Item', tipo: 'texto' },
      { titulo: 'Tipo', tipo: 'texto' },
      { titulo: 'Por kit', tipo: 'inteiro' },
      { titulo: 'Aptas', tipo: 'inteiro' },
      { titulo: 'Kits', tipo: 'inteiro' },
      { titulo: 'Sobra parada', tipo: 'inteiro' },
      { titulo: 'Gargalo', tipo: 'texto' },
    ],
    linhasItens,
  )
}
