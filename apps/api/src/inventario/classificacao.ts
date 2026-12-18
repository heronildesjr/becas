import {
  classificarItem,
  classificarNaoContado,
  itemAlterado,
  marcaDoItem,
  movimentoTocaItem,
  type Condicao,
  type EstadoAtual,
  type ItemClassificado,
  type OrigemItemContagem,
} from '@becas/shared'
import { ativoEfetivo, type Db, type LinhaLocal } from '../almoxarifado/mapeadores'
import {
  chaveDoBaldeContado,
  estadoDasUnidades,
  estadoDosBaldes,
  locaisComAncestrais,
  movimentosDepoisDe,
} from './retrato'

/** O que a classificação precisa de cada item (o mesmo formato da linha do banco). */
export interface ItemParaClassificacao {
  id: string
  origem: OrigemItemContagem
  varianteId: string
  unidadeId: string | null
  condicao: Condicao
  localId: string | null
  localContadoId: string | null
  qtdSistema: number
  qtdContada: number | null
  seqContagem: number | null
}

export interface ContagemParaClassificacao {
  id: string
  localId: string | null
  seqAbertura: number
}

export interface Classificacao {
  /**
   * Situação por item. Item ainda não contado (só na contagem aberta) fica fora do mapa, a não ser
   * que tenha mexido depois da marca (`ALTERADO`): sem situação e fora do resumo (7b).
   */
  porItem: Map<string, ItemClassificado>
  /** Locais citados (destinos e baldes) com os ancestrais: nome e ativo efetivo. */
  locais: Map<string, LinhaLocal>
}

/**
 * Classifica os itens contra o estado atual (§2.4 e §2.5 do plano da F3). Lê o estado das
 * unidades e dos baldes citados, os movimentos depois da marca de cada item e o ativo efetivo dos
 * locais de destino; a regra é toda do shared (`classificarItem`, `movimentoTocaItem`). Serve à
 * prévia (em revisão) e, dentro da transação, à aprovação.
 */
export async function classificarContagem(
  db: Db,
  contagem: ContagemParaClassificacao,
  itens: readonly ItemParaClassificacao[],
): Promise<Classificacao> {
  const unidadeIds = itens.flatMap((i) => (i.unidadeId === null ? [] : [i.unidadeId]))
  const baldes = itens.flatMap((i) =>
    i.unidadeId === null && i.localId !== null
      ? [{ varianteId: i.varianteId, condicao: i.condicao, localId: i.localId }]
      : [],
  )
  const marcas = itens.map((i) => marcaDoItem(i, contagem.seqAbertura))
  const marcaMinima = marcas.length === 0 ? contagem.seqAbertura : Math.min(...marcas)
  const destinos = itens.flatMap((i) => {
    const ids: string[] = []
    if (i.localContadoId !== null) ids.push(i.localContadoId)
    if (i.unidadeId === null && i.localId !== null) ids.push(i.localId)
    return ids
  })

  const [unidades, quantidades, movimentos, locais, escopo] = await Promise.all([
    estadoDasUnidades(db, unidadeIds),
    estadoDosBaldes(db, baldes),
    movimentosDepoisDe(db, marcaMinima, unidadeIds, [...new Set(baldes.map((b) => b.varianteId))]),
    locaisComAncestrais(db, destinos),
    contagem.localId === null
      ? Promise.resolve(null)
      : db.contagemLocal.findMany({
          where: { contagemId: contagem.id },
          select: { localId: true },
        }),
  ])
  const porLocal = new Map(locais.map((l) => [l.id, l]))
  const locaisInativos = new Set(
    destinos.filter((id) => porLocal.has(id) && !ativoEfetivo(id, porLocal)),
  )
  const locaisDoEscopo = escopo === null ? null : new Set(escopo.map((l) => l.localId))

  // movimentos por alvo: unidade pelo id; balde pela variante (o shared decide o resto)
  const porUnidade = new Map<string, typeof movimentos>()
  const porVariante = new Map<string, typeof movimentos>()
  for (const m of movimentos) {
    const [mapa, chave] =
      m.unidadeId === null ? [porVariante, m.varianteId] : [porUnidade, m.unidadeId]
    const lista = mapa.get(chave)
    if (lista) lista.push(m)
    else mapa.set(chave, [m])
  }

  const porItem = new Map<string, ItemClassificado>()
  itens.forEach((item, indice) => {
    const candidatos =
      item.unidadeId === null
        ? (porVariante.get(item.varianteId) ?? [])
        : (porUnidade.get(item.unidadeId) ?? [])
    const doAlvo = candidatos.filter((m) => movimentoTocaItem(item, m))
    const alterado = itemAlterado(marcas[indice] ?? contagem.seqAbertura, doAlvo)
    let atual: EstadoAtual
    if (item.unidadeId === null) {
      const qtd =
        item.localId === null
          ? 0
          : (quantidades.get(
              chaveDoBaldeContado({
                varianteId: item.varianteId,
                condicao: item.condicao,
                localId: item.localId,
              }),
            ) ?? 0)
      atual = { rastreio: 'QUANTIDADE', qtd }
    } else {
      const estado = unidades.get(item.unidadeId)
      atual =
        estado === undefined
          ? { rastreio: 'QUANTIDADE', qtd: 0 }
          : { rastreio: 'UNITARIO', status: estado.status, localId: estado.localId }
    }
    const contexto = { alterado, locaisDoEscopo, locaisInativos }
    const classificado =
      item.qtdContada === null
        ? classificarNaoContado(atual, contexto)
        : classificarItem({ ...item, qtdContada: item.qtdContada }, atual, contexto)
    if (classificado !== null) porItem.set(item.id, classificado)
  })
  return { porItem, locais: porLocal }
}
