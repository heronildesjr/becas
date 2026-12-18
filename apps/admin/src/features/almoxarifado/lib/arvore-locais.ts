import {
  PROFUNDIDADE_MAXIMA_LOCAL,
  ROTULO_TIPO_LOCAL,
  chaveTexto,
  descendentes,
  type Local,
} from '@becas/shared'

export interface NoArvore {
  local: Local
  filhos: NoArvore[]
  /** Unidades do local e de tudo o que está abaixo dele. */
  unidadesRamo: number
  /** Peças por quantidade do local e de tudo o que está abaixo dele. */
  pecasRamo: number
}

/** Monta a floresta pelos `paiId`, na ordem em que a API devolveu. Pai ausente vira raiz. */
export function montarArvore(locais: readonly Local[]): NoArvore[] {
  const nos = new Map<string, NoArvore>()
  for (const local of locais) {
    nos.set(local.id, { local, filhos: [], unidadesRamo: 0, pecasRamo: 0 })
  }
  const raizes: NoArvore[] = []
  for (const local of locais) {
    const no = nos.get(local.id)
    if (no === undefined) continue
    const pai = local.paiId === null ? undefined : nos.get(local.paiId)
    if (pai === undefined) raizes.push(no)
    else pai.filhos.push(no)
  }
  const somar = (no: NoArvore): void => {
    no.unidadesRamo = no.local.unidades
    no.pecasRamo = no.local.pecas
    for (const filho of no.filhos) {
      somar(filho)
      no.unidadesRamo += filho.unidadesRamo
      no.pecasRamo += filho.pecasRamo
    }
  }
  raizes.forEach(somar)
  return raizes
}

/** O texto casa com o nome ou o tipo do local (sem acento nem caixa, todos os termos). */
function casa(local: Local, texto: string): boolean {
  const termos = chaveTexto(texto).split(' ').filter(Boolean)
  const alvo = chaveTexto(`${local.nome} ${ROTULO_TIPO_LOCAL[local.tipo]}`)
  return termos.every((termo) => alvo.includes(termo))
}

/** Mantém os nós que casam e os ancestrais deles; um ramo que casa fica inteiro. */
export function filtrarArvore(raizes: readonly NoArvore[], texto: string): NoArvore[] {
  if (chaveTexto(texto) === '') return [...raizes]
  const filtrar = (no: NoArvore): NoArvore | null => {
    if (casa(no.local, texto)) return no
    const filhos = no.filhos.map(filtrar).filter((f): f is NoArvore => f !== null)
    return filhos.length === 0 ? null : { ...no, filhos }
  }
  return raizes.map(filtrar).filter((no): no is NoArvore => no !== null)
}

export interface LinhaArvore {
  no: NoArvore
  /** Nível na árvore, a raiz é 1 (vale para `aria-level`). */
  nivel: number
  paiId: string | null
  temFilhos: boolean
  aberto: boolean
  /** Posição entre os irmãos, a partir de 1 (`aria-posinset`). */
  posicao: number
  /** Quantos irmãos há (`aria-setsize`). */
  irmaos: number
}

/** As linhas que aparecem: filhos só dos nós abertos. Com `abrirTudo`, todos ficam abertos. */
export function linhasVisiveis(
  raizes: readonly NoArvore[],
  recolhidos: ReadonlySet<string>,
  abrirTudo = false,
): LinhaArvore[] {
  const linhas: LinhaArvore[] = []
  const visitar = (nos: readonly NoArvore[], nivel: number, paiId: string | null): void => {
    nos.forEach((no, i) => {
      const temFilhos = no.filhos.length > 0
      const aberto = temFilhos && (abrirTudo || !recolhidos.has(no.local.id))
      linhas.push({ no, nivel, paiId, temFilhos, aberto, posicao: i + 1, irmaos: nos.length })
      if (aberto) visitar(no.filhos, nivel + 1, no.local.id)
    })
  }
  visitar(raizes, 1, null)
  return linhas
}

export interface ResultadoTecla {
  /** Id do nó que recebe o foco. */
  focoId: string
  /** Abrir ou fechar o nó que estava em foco, quando a tecla pede. */
  alternar: 'abrir' | 'fechar' | null
}

/**
 * Teclado da árvore (padrão WAI-ARIA): setas para cima e para baixo andam pelas linhas visíveis;
 * Home e End vão às pontas; seta à direita abre o nó ou desce ao primeiro filho; seta à esquerda
 * fecha o nó ou sobe ao pai. Tecla que não pertence à árvore devolve `null`.
 */
export function acaoDaTecla(
  tecla: string,
  linhas: readonly LinhaArvore[],
  idAtual: string,
): ResultadoTecla | null {
  const indice = linhas.findIndex((l) => l.no.local.id === idAtual)
  const atual = linhas[indice]
  if (atual === undefined) return null
  const foco = (alvo: LinhaArvore | undefined): ResultadoTecla =>
    alvo === undefined
      ? { focoId: idAtual, alternar: null }
      : { focoId: alvo.no.local.id, alternar: null }
  switch (tecla) {
    case 'ArrowDown':
      return foco(linhas[indice + 1])
    case 'ArrowUp':
      return foco(linhas[indice - 1])
    case 'Home':
      return foco(linhas[0])
    case 'End':
      return foco(linhas[linhas.length - 1])
    case 'ArrowRight':
      if (atual.temFilhos && !atual.aberto) return { focoId: idAtual, alternar: 'abrir' }
      if (atual.temFilhos && atual.aberto) return foco(linhas[indice + 1])
      return foco(undefined)
    case 'ArrowLeft':
      if (atual.temFilhos && atual.aberto) return { focoId: idAtual, alternar: 'fechar' }
      return foco(linhas.find((l) => l.no.local.id === atual.paiId))
    default:
      return null
  }
}

/** "Inativo" ou "Inativo pelo local acima" (ativo, mas um ancestral está inativo). */
export function seloInativo(local: Pick<Local, 'ativo' | 'ativoEfetivo'>): string | null {
  if (!local.ativo) return 'Inativo'
  if (!local.ativoEfetivo) return 'Inativo pelo local acima'
  return null
}

function plural(n: number, singular: string, pluralTexto: string): string {
  return `${n} ${n === 1 ? singular : pluralTexto}`
}

/** "14 unidades, 40 peças"; sem nada, "Vazio". */
export function descreverRamo(unidades: number, pecas: number): string {
  const partes: string[] = []
  if (unidades > 0) partes.push(plural(unidades, 'unidade', 'unidades'))
  if (pecas > 0) partes.push(plural(pecas, 'peça', 'peças'))
  return partes.length === 0 ? 'Vazio' : partes.join(', ')
}

/** Níveis do ramo de `id` (ele mesmo conta 1): quanto o ramo cresce ao ser levado para baixo de outro pai. */
function alturaDoRamo(id: string, locais: readonly Local[]): number {
  const ramo = new Set(descendentes(id, locais))
  const raiz = locais.find((l) => l.id === id)
  if (raiz === undefined) return 1
  let maior = raiz.nivel
  for (const local of locais) if (ramo.has(local.id) && local.nivel > maior) maior = local.nivel
  return maior - raiz.nivel + 1
}

/**
 * Locais que podem ser o pai: ativos de verdade e que deixam o ramo dentro do limite de níveis.
 * Ao editar, ficam de fora o próprio local e tudo o que está abaixo dele (fecharia um laço).
 */
export function paisPossiveis(locais: readonly Local[], editando: Local | null): Local[] {
  const proibidos = new Set(editando === null ? [] : descendentes(editando.id, locais))
  const altura = editando === null ? 1 : alturaDoRamo(editando.id, locais)
  return locais.filter(
    (l) => l.ativoEfetivo && !proibidos.has(l.id) && l.nivel + altura <= PROFUNDIDADE_MAXIMA_LOCAL,
  )
}
