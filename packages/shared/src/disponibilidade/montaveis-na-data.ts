import { CONDICOES } from '../catalogo/enums'
import { STATUS_DO_RECORTE, type LinhaEstoque } from '../estoque/montaveis'
import {
  decomporLivre,
  livrePorNivel,
  reservasDoDia,
  type PecasPorCondicao,
  type ReservaNoPeriodo,
} from './livre'

export interface ReservaDaVariante extends ReservaNoPeriodo {
  varianteId: string
}

/**
 * Linhas de estoque livres num dia (recorte "disponível em uma data" dos montáveis). Para cada
 * variante: a capacidade (status não impeditivo, RN-03) menos as reservas que bloqueiam o dia,
 * decomposta por condição exata (D-128), com status `DISPONIVEL`. Somar as condições que atendem
 * a mínima de um item dá exatamente o que ainda cabe para aquela exigência.
 */
export function linhasLivresNaData(
  linhas: readonly LinhaEstoque[],
  reservas: readonly ReservaDaVariante[],
  dia: string,
): LinhaEstoque[] {
  const contaveis = STATUS_DO_RECORTE.ACERVO
  const porVariante = new Map<string, { base: LinhaEstoque; capacidade: PecasPorCondicao }>()
  for (const linha of linhas) {
    if (!contaveis.includes(linha.status)) continue
    const atual = porVariante.get(linha.varianteId) ?? { base: linha, capacidade: {} }
    atual.capacidade[linha.condicao] = (atual.capacidade[linha.condicao] ?? 0) + linha.qtd
    porVariante.set(linha.varianteId, atual)
  }
  const doDia = reservasDoDia(reservas, dia)
  const resultado: LinhaEstoque[] = []
  for (const [varianteId, { base, capacidade }] of porVariante) {
    const daVariante = doDia.filter((r) => r.varianteId === varianteId)
    const exato = decomporLivre(livrePorNivel(capacidade, daVariante))
    for (const condicao of CONDICOES) {
      const qtd = exato[condicao]
      if (qtd > 0) resultado.push({ ...base, condicao, status: 'DISPONIVEL', qtd })
    }
  }
  return resultado
}
