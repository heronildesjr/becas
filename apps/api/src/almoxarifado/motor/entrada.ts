import {
  MAX_QTD_SALDO_POR_ITEM,
  MAX_UNIDADES_POR_ITEM,
  MAX_UNIDADES_POR_LOTE,
  ROTULO_RASTREIO,
  calcularTransicao,
} from '@becas/shared'
import type { Db } from '../mapeadores'
import { uuidV7 } from '../../comum/uuid-v7'
import {
  atualizarSaldos,
  criarEntradas,
  efeitoNosBaldes,
  gravarMovimentos,
  type ItemPlanejadoDeEntrada,
} from './aplicar'
import { baldeDe, carregarFatos, travarBaldes } from './carregar'
import type { Contexto, ItemDeEntrada, Resultado } from './comandos'
import { Falhas, conferirLocalDeDestino } from './planejar'

type TipoDeEntrada = 'ENTRADA_COMPRA' | 'ENTRADA_LEGADO'

/** `baixa:<id do movimento>`: marca a entrada que corrige uma baixa (RA-05). */
export const refDeCorrecao = (baixaId: string): string => `baixa:${baixaId}`

/**
 * Entrada de um lote no estoque: cria as unidades (em bloco) e soma os baldes das peças por
 * quantidade. Chamada só pelo serviço de lotes, dentro da transação dele ou na do motor.
 */
export async function executarEntrada(
  tx: Db,
  tipo: TipoDeEntrada,
  itens: ItemDeEntrada[],
  contexto: Contexto,
): Promise<Resultado> {
  const falhas = new Falhas()
  const fatos = await carregarFatos(
    tx,
    [...new Set(itens.map((i) => i.varianteId))],
    itens.map((i) => i.localId),
  )

  const planejados: ItemPlanejadoDeEntrada[] = []
  let totalUnidades = 0
  itens.forEach((item, i) => {
    const caminho = `itens.${i}`
    const variante = fatos.variantes.get(item.varianteId)
    if (variante === undefined) {
      falhas.invalido(`${caminho}.varianteId`, 'Variante não encontrada.')
      return
    }
    if (item.rastreioEsperado !== variante.rastreio) {
      falhas.conflitante(
        `${caminho}.varianteId`,
        `O controle desta peça mudou para ${ROTULO_RASTREIO[variante.rastreio]} enquanto você preenchia. Revise o lote.`,
      )
    }
    if (!variante.ativa) {
      falhas.conflitante(
        `${caminho}.varianteId`,
        `${variante.rotulo} está inativa. Escolha outra variante.`,
      )
    }
    if (item.codigos !== null && variante.rastreio !== 'UNITARIO') {
      falhas.invalido(`${caminho}.codigos`, 'Peças por quantidade não têm código próprio.')
    }
    if (item.codigos !== null && tipo === 'ENTRADA_COMPRA') {
      falhas.invalido(
        `${caminho}.codigos`,
        'A etiqueta de uma compra é sempre gerada pelo sistema.',
      )
    }
    if (item.corrigeBaixaId !== null && tipo === 'ENTRADA_COMPRA') {
      falhas.invalido(`${caminho}.corrigeBaixaId`, 'Só a entrada de acervo corrige uma baixa.')
    }
    if (variante.rastreio === 'UNITARIO') {
      totalUnidades += item.qtd
      if (item.qtd > MAX_UNIDADES_POR_ITEM) {
        falhas.invalido(
          `${caminho}.qtd`,
          `No máximo ${MAX_UNIDADES_POR_ITEM} unidades por item. Divida em mais de um item.`,
        )
      }
    } else if (item.qtd > MAX_QTD_SALDO_POR_ITEM) {
      falhas.invalido(`${caminho}.qtd`, `A quantidade máxima por item é ${MAX_QTD_SALDO_POR_ITEM}.`)
    }
    conferirLocalDeDestino(item.localId, fatos.locais, falhas, `${caminho}.localId`)
    const transicao = calcularTransicao(
      tipo,
      null,
      { condicaoPara: item.condicao, localParaId: item.localId },
      variante.rastreio,
    )
    if (!transicao.ok) falhas.conflitante(caminho, `${variante.rotulo}: ${transicao.mensagem}`)
    planejados.push({
      item,
      caminho,
      rastreio: variante.rastreio,
      origemRef: item.corrigeBaixaId === null ? null : refDeCorrecao(item.corrigeBaixaId),
    })
  })
  if (totalUnidades > MAX_UNIDADES_POR_LOTE) {
    falhas.invalido(
      'itens',
      `O lote passa de ${MAX_UNIDADES_POR_LOTE} unidades. Divida a entrada em mais de um lote.`,
    )
  }

  await conferirCodigos(tx, planejados, falhas)
  await conferirCorrecoes(tx, planejados, falhas)
  if (!falhas.vazia) falhas.lancar()

  // peças por quantidade: baldes de destino (nunca há origem em entrada)
  const efeitos = efeitoNosBaldes(
    planejados.flatMap((p) =>
      p.rastreio === 'QUANTIDADE'
        ? [
            {
              origem: null,
              destino: baldeDe(p.item.varianteId, {
                condicao: p.item.condicao,
                status: 'DISPONIVEL',
                localId: p.item.localId,
              }),
              qtd: p.item.qtd,
            },
          ]
        : [],
    ),
  )
  const destinos = [...efeitos.values()].map((e) => e.balde)
  if (destinos.length > 0) await travarBaldes(tx, [], destinos)

  const { movimentos, criadas } = await criarEntradas(tx, planejados, tipo)
  const operacaoId = uuidV7()
  const ids = await gravarMovimentos(tx, movimentos, {
    operacaoId,
    usuarioId: contexto.usuarioId,
    em: contexto.em,
  })
  await atualizarSaldos(tx, efeitos)
  return { operacaoId, movimentos: ids.length, unidadesCriadas: criadas }
}

/** Códigos que já estão nas peças: 409 no código repetido. Só consulta quando há código informado. */
async function conferirCodigos(
  tx: Db,
  planejados: ItemPlanejadoDeEntrada[],
  falhas: Falhas,
): Promise<void> {
  const informados = planejados.flatMap((p) => p.item.codigos ?? [])
  if (informados.length === 0) return
  const existentes = new Set(
    (
      await tx.unidade.findMany({
        where: { codigo: { in: informados } },
        select: { codigo: true },
      })
    ).map((u) => u.codigo),
  )
  for (const p of planejados) {
    p.item.codigos?.forEach((codigo, j) => {
      if (existentes.has(codigo)) {
        falhas.conflitante(`${p.caminho}.codigos.${j}`, 'Já existe uma unidade com este código')
      }
    })
  }
}

/**
 * Correção de baixa: a baixa existe, é da mesma variante, ainda não foi corrigida e a quantidade não
 * passa da que foi baixada (em unidade, a schema do shared já exige 1).
 */
async function conferirCorrecoes(
  tx: Db,
  planejados: ItemPlanejadoDeEntrada[],
  falhas: Falhas,
): Promise<void> {
  const corrigindo = planejados.filter((p) => p.item.corrigeBaixaId !== null)
  if (corrigindo.length === 0) return
  const ids = corrigindo.flatMap((p) =>
    p.item.corrigeBaixaId === null ? [] : [p.item.corrigeBaixaId],
  )
  const [baixas, jaCorrigidas] = await Promise.all([
    tx.movimento.findMany({
      where: { id: { in: ids }, tipo: 'BAIXA' },
      select: { id: true, varianteId: true, qtd: true },
    }),
    tx.movimento.findMany({
      where: { origemRef: { in: ids.map(refDeCorrecao) }, tipo: 'ENTRADA_LEGADO' },
      select: { origemRef: true },
    }),
  ])
  const baixaPorId = new Map(baixas.map((b) => [b.id, b]))
  const corrigidas = new Set(jaCorrigidas.map((m) => m.origemRef))
  const vistas = new Set<string>()
  for (const p of corrigindo) {
    const baixaId = p.item.corrigeBaixaId
    if (baixaId === null) continue
    const path = `${p.caminho}.corrigeBaixaId`
    const baixa = baixaPorId.get(baixaId)
    if (baixa === undefined) falhas.invalido(path, 'Baixa não encontrada.')
    else if (baixa.varianteId !== p.item.varianteId) {
      falhas.invalido(path, 'A baixa é de outra variante.')
    } else if (corrigidas.has(refDeCorrecao(baixaId)) || vistas.has(baixaId)) {
      falhas.conflitante(path, 'Esta baixa já foi corrigida por uma entrada.')
    } else if (p.item.qtd > baixa.qtd) {
      falhas.conflitante(
        `${p.caminho}.qtd`,
        `A baixa foi de ${baixa.qtd} ${baixa.qtd === 1 ? 'peça' : 'peças'}: a correção não pode passar disso.`,
      )
    }
    vistas.add(baixaId)
  }
}
