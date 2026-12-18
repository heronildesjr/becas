import type { StatusUnidade } from '../almoxarifado/enums'
import { condicaoAtende } from '../catalogo/condicao'
import type { Condicao, RegraCor } from '../catalogo/enums'

/**
 * Becas completas montáveis e peça-gargalo (CONTEXT §2.6, D-096, D-097, D-098). Função pura: a API
 * agrega o estoque em linhas e chama `calcularMontaveis` uma vez por kit.
 */

export const RECORTES = ['AGORA', 'ACERVO'] as const
export type Recorte = (typeof RECORTES)[number]

/**
 * Status que contam em cada recorte. `MANUTENCAO`, `EXTRAVIADA` e `BAIXADA` nunca contam (RN-03).
 * Peças por quantidade: `AGORA` é o `saldo`; `ACERVO` soma o `saldo_fora` de uso e higienização.
 */
export const STATUS_DO_RECORTE: Record<Recorte, readonly StatusUnidade[]> = {
  AGORA: ['DISPONIVEL'],
  ACERVO: ['DISPONIVEL', 'SEPARADA', 'EM_USO', 'HIGIENIZACAO'],
}

/**
 * Recorte "disponível em uma data" (F5): as linhas já vêm livres naquele dia, descontadas as
 * reservas (`linhasLivresNaData`), todas com status `DISPONIVEL`.
 */
const STATUS_DA_DATA: readonly StatusUnidade[] = ['DISPONIVEL']

/** Estoque agregado: quantas peças de uma variante estão numa condição e num status. */
export interface LinhaEstoque {
  varianteId: string
  tipoPecaId: string
  modeloId: string
  tamanhoId: string
  /** Chave de texto da cor (D-043): sem acento, sem caixa. */
  corChave: string
  /** A cor como foi escrita. */
  cor: string
  condicao: Condicao
  status: StatusUnidade
  qtd: number
}

export interface TamanhoDoItem {
  id: string
  rotulo: string
  ordem: number
}

export interface ItemDoKitCalculo {
  id: string
  ordem: number
  tipoPecaId: string
  tipoNome: string
  modeloId: string | null
  modeloNome: string | null
  qtd: number
  obrigatorio: boolean
  regraCor: RegraCor
  /** Só em `FIXA`: a chave da cor exigida; nulo aceita qualquer cor. */
  corFixaChave: string | null
  /** Já efetiva: a mais exigente entre a do item e a do tipo (`condicaoMinimaEfetiva`). */
  condicaoMinima: Condicao
  /** A grade do tipo. */
  tamanhos: readonly TamanhoDoItem[]
}

export interface ResultadoItem {
  itemId: string
  rotulo: string
  obrigatorio: boolean
  qtdPorKit: number
  /** Peças aptas no recorte, somando os tamanhos. */
  aptas: number
  /** `m(i) = Σ_t ⌊A(i, t) / q(i)⌋`. */
  kits: number
  /** Peças aptas que sobram depois de montar o total (desbalanceamento). */
  sobra: number
  porTamanho: { tamanhoId: string; rotulo: string; aptas: number; kits: number }[]
}

export interface PecaDoPatamar {
  itemId: string
  rotulo: string
  tamanhoId: string | null
  tamanho: string | null
  /** A cor de turma, nos itens `POR_TURMA`; nulo nos demais. */
  cor: string | null
  qtd: number
}

export interface Patamar {
  /** Quantos kits a mais as peças liberam. */
  liberam: number
  pecas: PecaDoPatamar[]
}

export interface GargaloRef {
  itemId: string
  rotulo: string
}

export interface MontaveisPorTamanho {
  tamanhoId: string
  rotulo: string
  /** Kits se todos fossem com este tamanho do item. Não soma o total. */
  total: number
  /** O próprio item (com o tamanho) e os outros itens que dão o mínimo, na ordem do kit. */
  gargalos: (GargaloRef & { tamanho: string | null })[]
  proximo: Patamar | null
}

export interface ResultadoRecorte {
  total: number
  /** Itens obrigatórios com `m(i) = total`, na ordem do kit; o primeiro é o principal. */
  gargalos: GargaloRef[]
  itens: ResultadoItem[]
  /** Só itens obrigatórios com grade de mais de um tamanho. */
  porTamanho: { itemId: string; rotulo: string; tamanhos: MontaveisPorTamanho[] }[]
  /** Nulo quando o kit não tem item obrigatório. */
  proximo: Patamar | null
}

export interface MontaveisPorCor {
  /** Cor de turma; nulo quando o kit não tem item `POR_TURMA` ou nenhuma cor foi achada. */
  cor: string | null
  recortes: Record<Recorte, ResultadoRecorte> & { DATA?: ResultadoRecorte }
}

interface CorDeTurma {
  chave: string
  nome: string
}

export function rotuloDoItem(item: Pick<ItemDoKitCalculo, 'modeloNome' | 'tipoNome'>): string {
  return item.modeloNome ?? item.tipoNome
}

function indexarPorTipo(linhas: readonly LinhaEstoque[]): Map<string, LinhaEstoque[]> {
  const porTipo = new Map<string, LinhaEstoque[]>()
  for (const linha of linhas) {
    if (linha.qtd <= 0) continue
    const lista = porTipo.get(linha.tipoPecaId)
    if (lista) lista.push(linha)
    else porTipo.set(linha.tipoPecaId, [linha])
  }
  return porTipo
}

function modeloAtende(item: ItemDoKitCalculo, linha: LinhaEstoque): boolean {
  return item.modeloId === null || item.modeloId === linha.modeloId
}

/** A cor da linha serve ao item? `POR_TURMA` sem cor de turma não aceita nada. */
function corAtende(item: ItemDoKitCalculo, linha: LinhaEstoque, cor: CorDeTurma | null): boolean {
  if (item.regraCor === 'POR_TURMA') return cor !== null && linha.corChave === cor.chave
  return item.corFixaChave === null || item.corFixaChave === linha.corChave
}

/**
 * Cores em que existe ao menos uma peça candidata (qualquer condição, status do `ACERVO`) de um
 * item `POR_TURMA` obrigatório. Sem item `POR_TURMA` obrigatório, valem os opcionais. O nome
 * mostrado é o primeiro em ordem alfabética entre as grafias da mesma chave.
 */
function coresDeTurma(
  itens: readonly ItemDoKitCalculo[],
  porTipo: Map<string, LinhaEstoque[]>,
): CorDeTurma[] {
  const porTurma = itens.filter((item) => item.regraCor === 'POR_TURMA')
  const obrigatorios = porTurma.filter((item) => item.obrigatorio)
  const fontes = obrigatorios.length > 0 ? obrigatorios : porTurma
  const contaveis = STATUS_DO_RECORTE.ACERVO
  const nomes = new Map<string, string>()
  for (const item of fontes) {
    for (const linha of porTipo.get(item.tipoPecaId) ?? []) {
      if (!modeloAtende(item, linha) || !contaveis.includes(linha.status)) continue
      const atual = nomes.get(linha.corChave)
      if (atual === undefined || linha.cor.localeCompare(atual, 'pt-BR') < 0) {
        nomes.set(linha.corChave, linha.cor)
      }
    }
  }
  return [...nomes].map(([chave, nome]) => ({ chave, nome }))
}

interface Conta {
  item: ItemDoKitCalculo
  rotulo: string
  tamanhos: TamanhoDoItem[]
  /** `A(i, t)` na ordem de `tamanhos`. */
  aptas: number[]
  /** `⌊A(i, t) / q(i)⌋` na ordem de `tamanhos`. */
  kitsPorTamanho: number[]
  kits: number
}

function contarItem(
  item: ItemDoKitCalculo,
  porTipo: Map<string, LinhaEstoque[]>,
  cor: CorDeTurma | null,
  contaveis: readonly StatusUnidade[],
): Conta {
  const tamanhos = [...item.tamanhos].sort((a, b) => a.ordem - b.ordem)
  const posicao = new Map(tamanhos.map((tamanho, indice) => [tamanho.id, indice]))
  const aptas = tamanhos.map(() => 0)
  for (const linha of porTipo.get(item.tipoPecaId) ?? []) {
    if (!modeloAtende(item, linha) || !corAtende(item, linha, cor)) continue
    if (!contaveis.includes(linha.status)) continue
    if (!condicaoAtende(linha.condicao, item.condicaoMinima)) continue
    const indice = posicao.get(linha.tamanhoId)
    if (indice === undefined) continue
    aptas[indice] = (aptas[indice] ?? 0) + linha.qtd
  }
  const kitsPorTamanho = aptas.map((valor) => Math.floor(valor / item.qtd))
  const kits = kitsPorTamanho.reduce((soma, valor) => soma + valor, 0)
  return { item, rotulo: rotuloDoItem(item), tamanhos, aptas, kitsPorTamanho, kits }
}

/** O menor valor acima de `total`; sem nenhum, `total + 1`. */
function proximoValor(total: number, candidatos: readonly number[]): number {
  let menor = Number.POSITIVE_INFINITY
  for (const valor of candidatos) if (valor > total && valor < menor) menor = valor
  return Number.isFinite(menor) ? menor : total + 1
}

function corDaPeca(item: ItemDoKitCalculo, cor: CorDeTurma | null): string | null {
  return item.regraCor === 'POR_TURMA' && cor !== null ? cor.nome : null
}

function calcularRecorte(
  itens: readonly ItemDoKitCalculo[],
  porTipo: Map<string, LinhaEstoque[]>,
  cor: CorDeTurma | null,
  contaveis: readonly StatusUnidade[],
): ResultadoRecorte {
  const contas = itens.map((item) => contarItem(item, porTipo, cor, contaveis))
  const obrigatorias = contas.filter((conta) => conta.item.obrigatorio)
  const total = obrigatorias.length > 0 ? Math.min(...obrigatorias.map((conta) => conta.kits)) : 0
  const gargalosContas = obrigatorias.filter((conta) => conta.kits === total)

  const resultadoItens: ResultadoItem[] = contas.map((conta) => {
    const aptas = conta.aptas.reduce((soma, valor) => soma + valor, 0)
    return {
      itemId: conta.item.id,
      rotulo: conta.rotulo,
      obrigatorio: conta.item.obrigatorio,
      qtdPorKit: conta.item.qtd,
      aptas,
      kits: conta.kits,
      sobra: aptas - Math.min(conta.kits, total) * conta.item.qtd,
      porTamanho: conta.tamanhos.map((tamanho, indice) => ({
        tamanhoId: tamanho.id,
        rotulo: tamanho.rotulo,
        aptas: conta.aptas[indice] ?? 0,
        kits: conta.kitsPorTamanho[indice] ?? 0,
      })),
    }
  })

  let proximo: Patamar | null = null
  if (obrigatorias.length > 0) {
    const alvo = proximoValor(
      total,
      obrigatorias.map((conta) => conta.kits),
    )
    proximo = {
      liberam: alvo - total,
      pecas: gargalosContas.map((conta) => ({
        itemId: conta.item.id,
        rotulo: conta.rotulo,
        tamanhoId: null,
        tamanho: null,
        cor: corDaPeca(conta.item, cor),
        qtd: (alvo - total) * conta.item.qtd,
      })),
    }
  }

  const porTamanho = obrigatorias
    .filter((conta) => conta.tamanhos.length > 1)
    .map((conta) => {
      const outras = obrigatorias.filter((outra) => outra !== conta)
      const minimoOutras =
        outras.length > 0
          ? Math.min(...outras.map((outra) => outra.kits))
          : Number.POSITIVE_INFINITY
      const tamanhos: MontaveisPorTamanho[] = conta.tamanhos.map((tamanho, indice) => {
        const proprio = conta.kitsPorTamanho[indice] ?? 0
        const totalTamanho = Math.min(proprio, minimoOutras)
        const pecas: { conta: Conta; doTamanho: boolean }[] = []
        for (const candidata of obrigatorias) {
          if (candidata === conta) {
            if (proprio === totalTamanho) pecas.push({ conta: candidata, doTamanho: true })
          } else if (candidata.kits === totalTamanho) {
            pecas.push({ conta: candidata, doTamanho: false })
          }
        }
        const alvo = proximoValor(totalTamanho, [proprio, ...outras.map((outra) => outra.kits)])
        return {
          tamanhoId: tamanho.id,
          rotulo: tamanho.rotulo,
          total: totalTamanho,
          gargalos: pecas.map(({ conta: peca, doTamanho }) => ({
            itemId: peca.item.id,
            rotulo: peca.rotulo,
            tamanho: doTamanho ? tamanho.rotulo : null,
          })),
          proximo: {
            liberam: alvo - totalTamanho,
            pecas: pecas.map(({ conta: peca, doTamanho }) => ({
              itemId: peca.item.id,
              rotulo: peca.rotulo,
              tamanhoId: doTamanho ? tamanho.id : null,
              tamanho: doTamanho ? tamanho.rotulo : null,
              cor: corDaPeca(peca.item, cor),
              qtd: (alvo - totalTamanho) * peca.item.qtd,
            })),
          },
        }
      })
      return { itemId: conta.item.id, rotulo: conta.rotulo, tamanhos }
    })

  return {
    total,
    gargalos: gargalosContas.map((conta) => ({ itemId: conta.item.id, rotulo: conta.rotulo })),
    itens: resultadoItens,
    porTamanho,
    proximo,
  }
}

/**
 * Montáveis de um kit, por cor de turma e nos dois recortes (§3.1 do plano da F3). Cada kit é
 * calculado como se fosse o único: kits diferentes disputam as mesmas peças e os totais não se
 * somam. Linhas de tamanho fora da grade do item não contam.
 *
 * Com item `POR_TURMA`, uma entrada por cor de turma, ordenada pelo total do `ACERVO` (maior
 * primeiro) e depois pelo nome; a primeira é a de maior total. Sem item `POR_TURMA`, ou sem
 * nenhuma cor achada no estoque, uma única entrada com `cor = null` (nesse último caso os itens
 * `POR_TURMA` ficam com zero).
 */
export function calcularMontaveis(
  itens: readonly ItemDoKitCalculo[],
  linhas: readonly LinhaEstoque[],
  /** Com elas, cada cor ganha `recortes.DATA` (linhas de `linhasLivresNaData`). */
  linhasNaData?: readonly LinhaEstoque[],
): MontaveisPorCor[] {
  const ordenados = [...itens].sort((a, b) => a.ordem - b.ordem)
  const porTipo = indexarPorTipo(linhas)
  const cores = ordenados.some((item) => item.regraCor === 'POR_TURMA')
    ? coresDeTurma(ordenados, porTipo)
    : []
  const lista: (CorDeTurma | null)[] = cores.length > 0 ? cores : [null]
  const porTipoNaData = linhasNaData === undefined ? null : indexarPorTipo(linhasNaData)
  const resultado = lista.map((cor): MontaveisPorCor => ({
    cor: cor?.nome ?? null,
    recortes: {
      AGORA: calcularRecorte(ordenados, porTipo, cor, STATUS_DO_RECORTE.AGORA),
      ACERVO: calcularRecorte(ordenados, porTipo, cor, STATUS_DO_RECORTE.ACERVO),
      ...(porTipoNaData === null
        ? {}
        : { DATA: calcularRecorte(ordenados, porTipoNaData, cor, STATUS_DA_DATA) }),
    },
  }))
  return resultado.sort(
    (a, b) =>
      b.recortes.ACERVO.total - a.recortes.ACERVO.total ||
      (a.cor ?? '').localeCompare(b.cor ?? '', 'pt-BR'),
  )
}

function descreverPeca(peca: PecaDoPatamar): string {
  const tamanho = peca.tamanho === null ? '' : ` tam. ${peca.tamanho}`
  const cor = peca.cor === null ? '' : ` ${peca.cor}`
  return `${peca.rotulo}${tamanho}${cor}`
}

function juntar(partes: readonly string[]): string {
  if (partes.length <= 1) return partes.join('')
  return `${partes.slice(0, -1).join(', ')} e ${partes[partes.length - 1] ?? ''}`
}

/**
 * "Faltam 8 peças aptas de Faixa Azul royal para +4 kits." Com mais de um gargalo: "Faltam peças
 * aptas: 1 de Capelo clássico tam. 56 e 2 de Faixa, para +1 kit."
 */
export function fraseDoPatamar(patamar: Patamar): string {
  const kits = `+${patamar.liberam} ${patamar.liberam === 1 ? 'kit' : 'kits'}`
  const [unica] = patamar.pecas
  if (patamar.pecas.length === 1 && unica) {
    const um = unica.qtd === 1
    return `${um ? 'Falta' : 'Faltam'} ${unica.qtd} ${um ? 'peça apta' : 'peças aptas'} de ${descreverPeca(unica)} para ${kits}.`
  }
  const pecas = juntar(patamar.pecas.map((peca) => `${peca.qtd} de ${descreverPeca(peca)}`))
  return `Faltam peças aptas: ${pecas}, para ${kits}.`
}
