/**
 * Modelos de folha de etiquetas e a conta de onde cada etiqueta cai, em milímetros. Tudo aqui é
 * puro: a tela só desenha o que esta conta devolve.
 *
 * [REVISAR] As medidas de margem e espaçamento dependem da folha que for comprada e só se
 * confirmam com uma impressão de teste; por isso há a calibração por modelo (deslocamento
 * horizontal e vertical) na tela.
 */

export const MODELOS_DE_FOLHA = ['A4_21', 'A4_33', 'A4_65', 'ROLO'] as const
export type ModeloDeFolha = (typeof MODELOS_DE_FOLHA)[number]

export function ehModeloDeFolha(valor: unknown): valor is ModeloDeFolha {
  return MODELOS_DE_FOLHA.some((m) => m === valor)
}

/** O código de barras cabe? `sim` no modelo grande, `compacto` no baixo, `nao` no pequeno. */
export type SuporteDeBarras = 'sim' | 'compacto' | 'nao'

export interface EspecDoModelo {
  id: ModeloDeFolha
  rotulo: string
  /** Frase curta que ajuda a escolher o papel certo. */
  descricao: string
  paginaMm: { largura: number; altura: number }
  etiquetaMm: { largura: number; altura: number }
  colunas: number
  linhas: number
  /** Margem da página até a primeira etiqueta. */
  margemMm: { esquerda: number; topo: number }
  /** Espaço entre etiquetas vizinhas. */
  espacoMm: { colunas: number; linhas: number }
  barras: SuporteDeBarras
  /** Medidas do desenho dentro da etiqueta. */
  desenho: {
    paddingMm: number
    qrMm: number
    fonteCodigoPt: number
    fontePecaPt: number
    barrasAlturaMm: number
  }
}

export const MODELOS: Readonly<Record<ModeloDeFolha, EspecDoModelo>> = {
  A4_21: {
    id: 'A4_21',
    rotulo: 'A4, 21 por folha (3 x 7)',
    descricao: 'Etiqueta de 63,5 x 38,1 mm, com código de barras',
    paginaMm: { largura: 210, altura: 297 },
    etiquetaMm: { largura: 63.5, altura: 38.1 },
    colunas: 3,
    linhas: 7,
    margemMm: { esquerda: 7.25, topo: 15.15 },
    espacoMm: { colunas: 2.5, linhas: 0 },
    barras: 'sim',
    desenho: { paddingMm: 1.5, qrMm: 27, fonteCodigoPt: 13, fontePecaPt: 8, barrasAlturaMm: 10 },
  },
  A4_33: {
    id: 'A4_33',
    rotulo: 'A4, 33 por folha (3 x 11)',
    descricao: 'Etiqueta de 63,5 x 25,4 mm, com código de barras compacto',
    paginaMm: { largura: 210, altura: 297 },
    etiquetaMm: { largura: 63.5, altura: 25.4 },
    colunas: 3,
    linhas: 11,
    margemMm: { esquerda: 7.25, topo: 8.8 },
    espacoMm: { colunas: 2.5, linhas: 0 },
    barras: 'compacto',
    desenho: { paddingMm: 1.5, qrMm: 20, fonteCodigoPt: 11, fontePecaPt: 7, barrasAlturaMm: 6 },
  },
  A4_65: {
    id: 'A4_65',
    rotulo: 'A4, 65 por folha (5 x 13)',
    descricao: 'Etiqueta de 38,1 x 21,2 mm, só QR e texto',
    paginaMm: { largura: 210, altura: 297 },
    etiquetaMm: { largura: 38.1, altura: 21.2 },
    colunas: 5,
    linhas: 13,
    margemMm: { esquerda: 4.75, topo: 10.7 },
    espacoMm: { colunas: 2.5, linhas: 0 },
    barras: 'nao',
    desenho: { paddingMm: 1, qrMm: 18, fonteCodigoPt: 8, fontePecaPt: 5.5, barrasAlturaMm: 0 },
  },
  ROLO: {
    id: 'ROLO',
    rotulo: 'Rolo térmico, 1 por página (50 x 30 mm)',
    descricao: 'Uma etiqueta de 50 x 30 mm por página, com código de barras',
    paginaMm: { largura: 50, altura: 30 },
    etiquetaMm: { largura: 50, altura: 30 },
    colunas: 1,
    linhas: 1,
    margemMm: { esquerda: 0, topo: 0 },
    espacoMm: { colunas: 0, linhas: 0 },
    barras: 'sim',
    desenho: { paddingMm: 1.5, qrMm: 21, fonteCodigoPt: 11, fontePecaPt: 7, barrasAlturaMm: 8 },
  },
}

export const LIMITE_DE_ETIQUETAS = 500
export const MAX_COPIAS = 20
export const DESLOCAMENTO_MAXIMO_MM = 10

export function etiquetasPorFolha(modelo: ModeloDeFolha): number {
  const m = MODELOS[modelo]
  return m.colunas * m.linhas
}

export interface Deslocamento {
  xMm: number
  yMm: number
}

export const SEM_DESLOCAMENTO: Deslocamento = { xMm: 0, yMm: 0 }

/** Número inteiro dentro de `[min, max]`; texto que não é número cai em `padrao`. */
export function inteiroLimitado(valor: number, min: number, max: number, padrao: number): number {
  if (!Number.isFinite(valor)) return padrao
  return Math.min(max, Math.max(min, Math.trunc(valor)))
}

/** Posição da primeira etiqueta (1 até o total da folha). Rolo é sempre 1. */
export function normalizarInicio(inicio: number, modelo: ModeloDeFolha): number {
  if (modelo === 'ROLO') return 1
  return inteiroLimitado(inicio, 1, etiquetasPorFolha(modelo), 1)
}

export function normalizarCopias(copias: number): number {
  return inteiroLimitado(copias, 1, MAX_COPIAS, 1)
}

/** Deslocamento de calibração em milímetros: de -10 a 10, em passos de 0,1. */
export function limitarDeslocamento(valor: number): number {
  if (!Number.isFinite(valor)) return 0
  const limitado = Math.min(DESLOCAMENTO_MAXIMO_MM, Math.max(-DESLOCAMENTO_MAXIMO_MM, valor))
  return Math.round(limitado * 10) / 10
}

/** O código de barras entra? Só quando o modelo comporta e a pessoa ligou. */
export function incluiBarras(modelo: ModeloDeFolha, ligado: boolean): boolean {
  return ligado && MODELOS[modelo].barras !== 'nao'
}

export interface Posicao {
  coluna: number
  linha: number
  xMm: number
  yMm: number
}

/** Canto superior esquerdo da etiqueta no `slot` (0 a porFolha - 1, da esquerda para a direita, de cima para baixo). */
export function posicaoDoSlot(
  modelo: ModeloDeFolha,
  slot: number,
  deslocamento: Deslocamento = SEM_DESLOCAMENTO,
): Posicao {
  const m = MODELOS[modelo]
  const coluna = slot % m.colunas
  const linha = Math.floor(slot / m.colunas)
  const arredondar = (n: number) => Math.round(n * 100) / 100
  return {
    coluna,
    linha,
    xMm: arredondar(
      m.margemMm.esquerda + coluna * (m.etiquetaMm.largura + m.espacoMm.colunas) + deslocamento.xMm,
    ),
    yMm: arredondar(
      m.margemMm.topo + linha * (m.etiquetaMm.altura + m.espacoMm.linhas) + deslocamento.yMm,
    ),
  }
}

export interface EtiquetaColocada extends Posicao {
  /** Posição na lista de etiquetas (já com as cópias). */
  indice: number
  slot: number
}

/**
 * Reparte as etiquetas pelas folhas. A primeira folha começa em `inicio` (para aproveitar folha
 * já usada); as seguintes, sempre na primeira posição. Devolve só as etiquetas, por folha.
 */
export function distribuir(
  total: number,
  modelo: ModeloDeFolha,
  inicio: number,
  deslocamento: Deslocamento = SEM_DESLOCAMENTO,
): EtiquetaColocada[][] {
  const porFolha = etiquetasPorFolha(modelo)
  const folhas: EtiquetaColocada[][] = []
  let slot = normalizarInicio(inicio, modelo) - 1
  let folha: EtiquetaColocada[] | null = null
  for (let indice = 0; indice < total; indice += 1) {
    if (folha === null) {
      folha = []
      folhas.push(folha)
    } else if (slot >= porFolha) {
      // Encheu a folha: a próxima começa na primeira posição.
      folha = []
      folhas.push(folha)
      slot = 0
    }
    folha.push({ indice, slot, ...posicaoDoSlot(modelo, slot, deslocamento) })
    slot += 1
  }
  return folhas
}

export interface ListaExpandida<T> {
  lista: T[]
  /** Quantas etiquetas ficaram de fora por causa do limite. */
  cortadas: number
}

/** Cada item repetido `copias` vezes, na ordem; passou do limite, o excesso é cortado e contado. */
export function expandirCopias<T>(
  itens: readonly T[],
  copias: number,
  limite: number = LIMITE_DE_ETIQUETAS,
): ListaExpandida<T> {
  const n = normalizarCopias(copias)
  const lista: T[] = []
  for (const item of itens) {
    for (let i = 0; i < n; i += 1) lista.push(item)
  }
  const cortadas = Math.max(0, lista.length - limite)
  return { lista: cortadas > 0 ? lista.slice(0, limite) : lista, cortadas }
}

/** "21 etiquetas em 1 folha", "22 etiquetas em 2 folhas". */
export function resumirImpressao(
  total: number,
  modelo: ModeloDeFolha,
  inicio: number,
  deslocamento: Deslocamento = SEM_DESLOCAMENTO,
): string {
  const etiquetas = total === 1 ? '1 etiqueta' : `${total} etiquetas`
  if (total === 0) return 'Nenhuma etiqueta para imprimir'
  const folhas = distribuir(total, modelo, inicio, deslocamento).length
  const unidade = modelo === 'ROLO' ? 'página' : 'folha'
  return `${etiquetas} em ${folhas} ${folhas === 1 ? unidade : `${unidade}s`}`
}

/** Escala da prévia na tela: a folha A4 inteira cabe em celular; a etiqueta do rolo é ampliada para dar para ler. */
export function escalaDaPrevia(modelo: ModeloDeFolha): number {
  return modelo === 'ROLO' ? 1.6 : 0.42
}
