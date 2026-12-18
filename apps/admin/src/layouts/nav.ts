import {
  BellRing,
  ClipboardCheck,
  ClipboardList,
  House,
  Layers,
  LayoutDashboard,
  PackageCheck,
  PackagePlus,
  QrCode,
  Ruler,
  ScanBarcode,
  Shapes,
  Shirt,
  SwatchBook,
  Tags,
  Truck,
  UsersRound,
  Warehouse,
  type LucideIcon,
} from 'lucide-react'
import { PERMISSOES_ALMOXARIFADO, PERMISSOES_ESTOQUE, type PapelEquipe } from '@becas/shared'

export interface ItemNav {
  to: string
  label: string
  icon: LucideIcon
  /** Papéis que enxergam o item; sem a lista, todos enxergam. */
  papeis?: readonly PapelEquipe[]
  /** Ativa só na rota exata. */
  end?: boolean
  /** Outros caminhos que também marcam o item como atual. */
  tambem?: readonly string[]
  /** Contagem que aparece ao lado do rótulo, como texto (não só cor). */
  contador?: 'reavaliacoes' | 'alertas'
}

export interface SecaoNav {
  key: string
  /** Sem rótulo, a seção é uma lista plana; com rótulo, vira um grupo recolhível. */
  label: string | null
  itens: readonly ItemNav[]
}

/** Cada fase acrescenta suas entradas aqui, junto com a tela. O mapa planejado está em docs/arquitetura-informacao.md. */
export const SECOES_NAV: readonly SecaoNav[] = [
  {
    key: 'geral',
    label: null,
    itens: [{ to: '/', label: 'Início', icon: House, end: true }],
  },
  {
    key: 'catalogo',
    label: 'Catálogo',
    itens: [
      { to: '/catalogo/grades', label: 'Grades', icon: Ruler },
      { to: '/catalogo/tipos', label: 'Tipos de peça', icon: Shapes },
      { to: '/catalogo/modelos', label: 'Modelos', icon: Shirt },
      { to: '/catalogo/variantes', label: 'Variantes', icon: SwatchBook },
      { to: '/catalogo/kits', label: 'Kits', icon: PackageCheck },
    ],
  },
  {
    key: 'almoxarifado',
    label: 'Almoxarifado',
    itens: [
      {
        to: '/almoxarifado/unidades',
        label: 'Unidades',
        icon: Tags,
        papeis: PERMISSOES_ALMOXARIFADO.lerEstoque,
      },
      {
        to: '/almoxarifado/saldos',
        label: 'Saldos',
        icon: Layers,
        papeis: PERMISSOES_ALMOXARIFADO.lerEstoque,
      },
      {
        to: '/almoxarifado/movimentacao',
        label: 'Movimentação',
        icon: ScanBarcode,
        papeis: PERMISSOES_ALMOXARIFADO.operar,
      },
      {
        to: '/almoxarifado/entradas',
        label: 'Entradas',
        icon: PackagePlus,
        papeis: PERMISSOES_ALMOXARIFADO.operar,
      },
      {
        to: '/almoxarifado/locais',
        label: 'Locais',
        icon: Warehouse,
        papeis: PERMISSOES_ALMOXARIFADO.lerEstoque,
      },
      {
        to: '/almoxarifado/fornecedores',
        label: 'Fornecedores',
        icon: Truck,
        papeis: PERMISSOES_ALMOXARIFADO.lerEntradas,
      },
      {
        to: '/almoxarifado/reavaliacao',
        label: 'Reavaliação',
        icon: ClipboardCheck,
        papeis: PERMISSOES_ALMOXARIFADO.operar,
        contador: 'reavaliacoes',
      },
      {
        to: '/almoxarifado/etiquetas',
        label: 'Etiquetas',
        icon: QrCode,
        papeis: PERMISSOES_ALMOXARIFADO.operar,
      },
    ],
  },
  {
    key: 'estoque',
    label: 'Estoque',
    itens: [
      {
        to: '/estoque/painel',
        label: 'Painel de estoque',
        icon: LayoutDashboard,
        papeis: PERMISSOES_ESTOQUE.lerPainel,
      },
      {
        to: '/estoque/inventarios',
        label: 'Inventários',
        icon: ClipboardList,
        papeis: PERMISSOES_ESTOQUE.contar,
      },
      {
        to: '/estoque/alertas',
        label: 'Alertas',
        icon: BellRing,
        papeis: PERMISSOES_ESTOQUE.lerAlertas,
        contador: 'alertas',
      },
    ],
  },
  {
    key: 'administracao',
    label: 'Administração',
    itens: [{ to: '/usuarios', label: 'Usuários', icon: UsersRound, papeis: ['ADMIN'] }],
  },
]

function enxerga(item: ItemNav, papel: PapelEquipe): boolean {
  return !item.papeis || item.papeis.includes(papel)
}

/** Remove o que o papel não enxerga e as seções que ficam vazias. */
export function filtrarPorPapel(secoes: readonly SecaoNav[], papel: PapelEquipe): SecaoNav[] {
  return secoes
    .map((secao) => ({ ...secao, itens: secao.itens.filter((item) => enxerga(item, papel)) }))
    .filter((secao) => secao.itens.length > 0)
}

function casa(caminho: string, pathname: string, exato: boolean): boolean {
  if (caminho === '/') return pathname === '/'
  if (pathname === caminho) return true
  return !exato && pathname.startsWith(`${caminho}/`)
}

/** Caminhos que marcam o item como atual para o pathname dado (o mais longo que casa). */
function especificidade(item: ItemNav, pathname: string): number {
  const caminhos = [item.to, ...(item.tambem ?? [])]
  return caminhos.reduce(
    (melhor, caminho) =>
      casa(caminho, pathname, item.end ?? false) ? Math.max(melhor, caminho.length) : melhor,
    -1,
  )
}

/** Item atual para o pathname: o de caminho mais longo entre os que casam. */
/** Até este total de itens, todos os grupos ficam abertos; acima, só o grupo atual. */
export const LIMITE_ITENS_SEM_RECOLHER = 6

/** Decide se os grupos começam recolhidos (fechados exceto o da rota atual). */
export function deveRecolherGrupos(secoes: readonly SecaoNav[]): boolean {
  const total = secoes.reduce((soma, secao) => soma + secao.itens.length, 0)
  return total > LIMITE_ITENS_SEM_RECOLHER
}

export function itemDaRota(secoes: readonly SecaoNav[], pathname: string): ItemNav | undefined {
  let atual: ItemNav | undefined
  let melhor = -1
  for (const secao of secoes) {
    for (const item of secao.itens) {
      const peso = especificidade(item, pathname)
      if (peso > melhor) {
        melhor = peso
        atual = item
      }
    }
  }
  return atual
}

/** Chave da seção que contém a rota atual (casa pelo caminho mais longo). */
export function grupoDaRota(secoes: readonly SecaoNav[], pathname: string): string | undefined {
  const item = itemDaRota(secoes, pathname)
  return secoes.find((secao) => item !== undefined && secao.itens.includes(item))?.key
}
