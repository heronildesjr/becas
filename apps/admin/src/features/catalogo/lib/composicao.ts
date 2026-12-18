import { descreverComposicao, type Composicao, type Kit } from '@becas/shared'
import { pluralizar } from './previa'

/** Composição legível de um kit já gravado (coluna da lista, leitura e teste). */
export function descreverKit(kit: Pick<Kit, 'itens'>): Composicao {
  return descreverComposicao(
    kit.itens.map((item) => ({
      tipoNome: item.tipoPeca.nome,
      modeloNome: item.modelo?.nome ?? null,
      qtd: item.qtd,
      obrigatorio: item.obrigatorio,
      regraCor: item.regraCor,
      corFixa: item.corFixa,
      condicaoMin: item.condicaoMin,
      condicaoMinTipo: item.tipoPeca.condicaoMinLocacao,
    })),
  )
}

/**
 * Resumo para leitor de tela da prévia do kit: "3 itens, 2 obrigatórios, 3 peças por beca
 * completa." mais os avisos (sem obrigatório, inativos).
 */
export function resumoFalado(
  composicao: Pick<Composicao, 'obrigatorios' | 'opcionais' | 'totalPecasObrigatorias'>,
  semObrigatorio: boolean,
  inativos: readonly string[],
): string {
  const itens = composicao.obrigatorios.length + composicao.opcionais.length
  if (itens === 0) return 'Nenhum item no kit.'
  const partes = [
    pluralizar(itens, 'item', 'itens'),
    pluralizar(composicao.obrigatorios.length, 'obrigatório', 'obrigatórios'),
    `${pluralizar(composicao.totalPecasObrigatorias, 'peça', 'peças')} por beca completa`,
  ]
  let texto = `${partes.join(', ')}.`
  if (semObrigatorio) texto += ' Aviso: nenhum item obrigatório.'
  if (inativos.length > 0) texto += ` Aviso: inativos: ${inativos.join(', ')}.`
  return texto
}
