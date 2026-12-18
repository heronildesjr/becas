import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  cn,
} from '@becas/ui'
// caminhos diretos (não o barrel): o shell não deve puxar telas e etiquetas para o chunk de entrada
import { useResumoAlmoxarifado } from '@/features/almoxarifado/api/resumo.api'
import {
  SENTIDO_DO_CONTADOR,
  contagemCurta,
  nomeDoItemComContagem,
} from '@/features/almoxarifado/lib/contador-menu'
import { useResumoEstoque } from '@/features/estoque/api/painel.api'
import { deveRecolherGrupos, grupoDaRota, itemDaRota, type ItemNav, type SecaoNav } from './nav'

const CLASSE_ITEM =
  'flex h-9 items-center gap-2.5 rounded-md px-2.5 text-sm font-medium text-sidebar-foreground outline-none transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-3 focus-visible:ring-sidebar-ring/50 pointer-coarse:h-10'
const CLASSE_ATIVO = 'bg-sidebar-accent text-sidebar-accent-foreground'

interface Props {
  secoes: readonly SecaoNav[]
  recolhida: boolean
  /** Chamado ao escolher um item (fecha o menu em Sheet no celular). */
  onNavegar?: () => void
}

function LinkItem({
  item,
  ativo,
  recolhida,
  onNavegar,
  contagem,
}: {
  item: ItemNav
  ativo: boolean
  recolhida: boolean
  onNavegar?: () => void
  /** Número pendente do item (só os que têm `contador`); zero não aparece. */
  contagem?: number
}) {
  const nome =
    contagem === undefined || item.contador === undefined
      ? item.label
      : nomeDoItemComContagem(item.label, contagem, SENTIDO_DO_CONTADOR[item.contador])
  const link = (
    <Link
      to={item.to}
      onClick={onNavegar}
      aria-current={ativo ? 'page' : undefined}
      aria-label={recolhida || (contagem ?? 0) > 0 ? nome : undefined}
      className={cn(CLASSE_ITEM, ativo && CLASSE_ATIVO, recolhida && 'justify-center px-0')}
    >
      <item.icon className="size-4 shrink-0" aria-hidden />
      {!recolhida && <span className="truncate">{item.label}</span>}
      {!recolhida && (contagem ?? 0) > 0 && (
        <span
          aria-hidden
          className="ml-auto rounded-md bg-sidebar-primary px-1.5 text-xs font-semibold text-sidebar-primary-foreground tabular-nums"
        >
          {contagemCurta(contagem ?? 0)}
        </span>
      )}
    </Link>
  )
  if (!recolhida) return link
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{nome}</TooltipContent>
    </Tooltip>
  )
}

export function SidebarNav({ secoes, recolhida, onNavegar }: Props) {
  const { pathname } = useLocation()
  const itemAtual = itemDaRota(secoes, pathname)
  const grupoAtual = grupoDaRota(secoes, pathname)

  // Aberto ou fechado por ajuste manual; sem ajuste, menus pequenos ficam todos abertos e
  // menus grandes só abrem o grupo da rota atual.
  const [ajustes, setAjustes] = useState<Record<string, boolean>>({})
  const [grupoAnterior, setGrupoAnterior] = useState(grupoAtual)
  if (grupoAtual !== grupoAnterior) {
    setGrupoAnterior(grupoAtual)
    setAjustes((atual) =>
      Object.fromEntries(Object.entries(atual).filter(([chave]) => chave !== grupoAtual)),
    )
  }

  const recolherGrupos = deveRecolherGrupos(secoes)
  const temContador = (tipo: ItemNav['contador']) =>
    secoes.some((secao) => secao.itens.some((i) => i.contador === tipo))
  const resumo = useResumoAlmoxarifado({ enabled: temContador('reavaliacoes') })
  const resumoEstoque = useResumoEstoque({ enabled: temContador('alertas') })
  const contagemDe = (item: ItemNav): number | undefined => {
    if (item.contador === 'reavaliacoes') return resumo.data?.reavaliacoesPendentes
    if (item.contador === 'alertas') return resumoEstoque.data?.abaixoDoMinimo
    return undefined
  }
  const aberto = (chave: string) => ajustes[chave] ?? (!recolherGrupos || chave === grupoAtual)

  return (
    <nav aria-label="Menu principal" className="flex flex-col gap-1 p-2">
      {secoes.map((secao) => {
        const itens = secao.itens.map((item) => (
          <li key={item.to}>
            <LinkItem
              item={item}
              ativo={item === itemAtual}
              recolhida={recolhida}
              onNavegar={onNavegar}
              contagem={contagemDe(item)}
            />
          </li>
        ))

        if (secao.label === null || recolhida) {
          return (
            <ul key={secao.key} className="flex flex-col gap-1">
              {itens}
            </ul>
          )
        }

        return (
          <Collapsible
            key={secao.key}
            open={aberto(secao.key)}
            onOpenChange={(valor) => setAjustes((atual) => ({ ...atual, [secao.key]: valor }))}
          >
            <CollapsibleTrigger className="flex h-8 w-full items-center justify-between rounded-md px-2.5 text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-sidebar-ring/50 pointer-coarse:h-10">
              {secao.label}
              <ChevronDown
                className={cn('size-4 transition-transform', aberto(secao.key) && 'rotate-180')}
                aria-hidden
              />
            </CollapsibleTrigger>
            <CollapsibleContent>
              <ul className="flex flex-col gap-1 pt-1">{itens}</ul>
            </CollapsibleContent>
          </Collapsible>
        )
      })}
    </nav>
  )
}
