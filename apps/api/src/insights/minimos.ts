import {
  aptasParaMinimo,
  chaveTexto,
  faltaParaMinimo,
  situacaoDoMinimo,
  type AlertaMinimo,
  type Condicao,
} from '@becas/shared'
import { SELECAO_VARIANTE_DO_ESTOQUE, varianteDoEstoque, type Db } from '../almoxarifado/mapeadores'
import { carregarEstoqueAgregado } from '../composicao/estoque-agregado'
import type { Prisma } from '../generated/prisma/client'

export interface FiltroMinimos {
  tipoPecaId?: string
  q?: string
}

/**
 * Situação do estoque mínimo de cada variante com mínimo definido e ativo efetivo (RA-07, D-098,
 * D-099). Parte das variantes, não do estoque: variante com mínimo e sem nenhuma peça também
 * aparece (zerada). As aptas seguem a condição mínima de locação do tipo; o alerta mede o recorte
 * `ACERVO` e mostra o `AGORA`. Só leitura, calculado na hora (sem tabela).
 */
export async function situacaoDosMinimos(
  db: Db,
  filtro: FiltroMinimos = {},
): Promise<AlertaMinimo[]> {
  const busca = filtro.q?.trim() ?? ''
  const chave = chaveTexto(busca)
  const where: Prisma.VarianteWhereInput = {
    estoqueMinimo: { not: null },
    ativo: true,
    modelo: {
      ativo: true,
      tipoPeca: {
        ativo: true,
        ...(filtro.tipoPecaId === undefined ? {} : { id: filtro.tipoPecaId }),
      },
    },
    ...(busca === ''
      ? {}
      : {
          OR: [
            { modelo: { nomeChave: { contains: chave } } },
            { modelo: { tipoPeca: { nomeChave: { contains: chave } } } },
            { corChave: { contains: chave } },
          ],
        }),
  }
  const variantes = await db.variante.findMany({
    where,
    select: {
      ...SELECAO_VARIANTE_DO_ESTOQUE,
      estoqueMinimo: true,
      modelo: {
        select: {
          ...SELECAO_VARIANTE_DO_ESTOQUE.modelo.select,
          tipoPeca: {
            select: {
              ...SELECAO_VARIANTE_DO_ESTOQUE.modelo.select.tipoPeca.select,
              condicaoMinLocacao: true,
            },
          },
        },
      },
    },
  })
  if (variantes.length === 0) return []
  const tipos = [...new Set(variantes.map((v) => v.modelo.tipoPeca.id))]
  const linhas = await carregarEstoqueAgregado(db, tipos)
  const porVariante = new Map<string, typeof linhas>()
  for (const linha of linhas) {
    const lista = porVariante.get(linha.varianteId)
    if (lista) lista.push(linha)
    else porVariante.set(linha.varianteId, [linha])
  }

  return variantes.map((v) => {
    const minimo = v.estoqueMinimo ?? 0
    const condicaoMin: Condicao = v.modelo.tipoPeca.condicaoMinLocacao
    const aptas = aptasParaMinimo(porVariante.get(v.id) ?? [], condicaoMin)
    return {
      variante: varianteDoEstoque(v),
      minimo,
      aptasAcervo: aptas.aptasAcervo,
      aptasAgora: aptas.aptasAgora,
      falta: faltaParaMinimo(aptas.aptasAcervo, minimo),
      situacao: situacaoDoMinimo(aptas.aptasAcervo, minimo),
    }
  })
}

const ORDEM_SITUACAO = { ZERADO: 0, ABAIXO: 1, OK: 2 } as const

/** Só as variantes abaixo do mínimo: zeradas primeiro, depois a maior falta, depois o rótulo. */
export function soAlertas(minimos: readonly AlertaMinimo[]): AlertaMinimo[] {
  return minimos
    .filter((m) => m.situacao !== 'OK')
    .sort(
      (a, b) =>
        ORDEM_SITUACAO[a.situacao] - ORDEM_SITUACAO[b.situacao] ||
        b.falta - a.falta ||
        a.variante.rotulo.localeCompare(b.variante.rotulo, 'pt-BR') ||
        a.variante.id.localeCompare(b.variante.id),
    )
}
