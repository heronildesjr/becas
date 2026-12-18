import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Inbox,
  Search,
  SearchX,
} from 'lucide-react'
import { Fragment, useEffect, useState, type ReactNode } from 'react'
import type { Paginado } from '@becas/shared'
import type { ListControls } from '../hooks/use-list-query'
import { valorAposMudancaDeInitial } from '../lib/busca'
import { cn } from '../lib/utils'
import { EmptyState } from './empty-state'
import { ErroCarga } from './erro-carga'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'
import { Skeleton } from './ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table'

export interface Column<T> {
  /** Chave única e, se `sortable`, o campo enviado ao backend em `sort`. */
  key: string
  header: string
  sortable?: boolean
  className?: string
  render: (row: T) => ReactNode
  /**
   * Papel do campo no layout de card (tablet e celular). Se omitido:
   * - a 1ª coluna vira `title`;
   * - uma coluna com `key: 'actions'` vira `actions`;
   * - as demais viram `field` (rótulo e valor).
   */
  card?: 'title' | 'actions' | 'field' | 'hidden'
  /** Rótulo do campo no card (padrão: `header`). */
  cardLabel?: string
  /**
   * No card, o valor quebra linha em vez de truncar: para textos que não podem perder o fim
   * (progresso, frases).
   */
  quebrarNoCard?: boolean
}

interface DataListProps<T> {
  controls: ListControls
  columns: Column<T>[]
  result?: Paginado<T>
  isLoading: boolean
  isError?: boolean
  getRowId: (row: T) => string
  searchPlaceholder?: string
  emptyMessage?: string
  /** Ação do estado vazio no primeiro uso (ex.: botão "Novo usuário"). */
  emptyAction?: ReactNode
  /** Mensagem de erro de carga (padrão genérico). */
  errorMessage?: string
  /** Controles de filtro renderizados na toolbar (ex.: <FilterSelect />). */
  filters?: ReactNode
  /** Oculta o campo de busca (listagens sem busca textual no backend). */
  hideSearch?: boolean
  /** Fim da toolbar, alinhado à direita (ex.: alternância lista e grade). */
  toolbarEnd?: ReactNode
  /**
   * Modo grade: com `renderGrid`, troca tabela e cards por uma grade em todos
   * os tamanhos. Filtros, estados e paginação são os mesmos.
   */
  grid?: boolean
  renderGrid?: (row: T) => ReactNode
  /**
   * Recarga em andamento (o `isFetching` da consulta). Com dados na tela, a lista fica com
   * `aria-busy` e as linhas esmaecem; o conteúdo não é trocado por esqueleto.
   */
  isFetching?: boolean
}

/** Classifica cada coluna no papel que ocupa no layout de card. */
function cardRole<T>(col: Column<T>, index: number): NonNullable<Column<T>['card']> {
  if (col.card) return col.card
  if (col.key === 'actions') return 'actions'
  if (index === 0) return 'title'
  return 'field'
}

export function DataList<T>({
  controls,
  columns,
  result,
  isLoading,
  isError,
  getRowId,
  searchPlaceholder = 'Buscar…',
  emptyMessage = 'Nenhum registro encontrado.',
  emptyAction,
  errorMessage,
  filters,
  hideSearch,
  toolbarEnd,
  grid,
  renderGrid,
  isFetching,
}: DataListProps<T>) {
  const { query, setSearch, toggleSort, setPage } = controls
  const rows = result?.data ?? []
  const meta = result?.meta
  const recarregando = !!isFetching && !isLoading && result !== undefined
  const estadoDeRecarga = recarregando ? 'true' : undefined
  const esmaecer = cn('transition-opacity', recarregando && 'opacity-60')

  const titleCol = columns.find((c, i) => cardRole(c, i) === 'title')
  const actionsCol = columns.find((c, i) => cardRole(c, i) === 'actions')
  const fieldCols = columns.filter((c, i) => cardRole(c, i) === 'field')

  const vazio = (
    <EstadoVazio
      filtrado={controls.filtrado}
      mensagem={emptyMessage}
      acao={emptyAction}
      onLimpar={controls.limparFiltros}
    />
  )

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {!hideSearch && (
          <SearchInput initial={query.q} placeholder={searchPlaceholder} onChange={setSearch} />
        )}
        {filters}
        {!grid && <MobileSort columns={columns} controls={controls} />}
        {toolbarEnd && <div className="ml-auto">{toolbarEnd}</div>}
      </div>

      {grid && renderGrid ? (
        <div
          aria-busy={estadoDeRecarga}
          className={cn(
            'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4',
            esmaecer,
          )}
        >
          {isLoading &&
            Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={`skg-${i}`} className="aspect-[3/2] rounded-lg" />
            ))}
          {!isLoading && isError && <ErroCarga mensagem={errorMessage} className="col-span-full" />}
          {!isLoading && !isError && rows.length === 0 && (
            <div className="col-span-full rounded-lg border p-6">{vazio}</div>
          )}
          {!isLoading &&
            !isError &&
            rows.map((row) => <Fragment key={getRowId(row)}>{renderGrid(row)}</Fragment>)}
        </div>
      ) : (
        <>
          {/* Desktop: tabela */}
          <div
            aria-busy={estadoDeRecarga}
            className={cn('hidden rounded-md border lg:block', esmaecer)}
          >
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40">
                  {columns.map((col) => (
                    <TableHead
                      key={col.key}
                      className={col.className}
                      aria-sort={
                        col.sortable ? ariaSort(query.sort === col.key, query.order) : undefined
                      }
                    >
                      {col.sortable ? (
                        <button
                          type="button"
                          onClick={() => toggleSort(col.key)}
                          className="-ml-1 inline-flex min-h-6 items-center gap-1 rounded-md px-1 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                        >
                          {col.header}
                          <SortIcon active={query.sort === col.key} order={query.order} />
                        </button>
                      ) : (
                        col.header
                      )}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading &&
                  Array.from({ length: 6 }).map((_, i) => (
                    <TableRow key={`sk-${i}`} className="even:bg-muted/40">
                      {columns.map((col) => (
                        <TableCell key={col.key} className={col.className}>
                          <Skeleton className="h-4 w-24" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}

                {!isLoading && isError && (
                  <TableRow>
                    <TableCell colSpan={columns.length} className="p-3">
                      <ErroCarga mensagem={errorMessage} className="border-0" />
                    </TableCell>
                  </TableRow>
                )}

                {!isLoading && !isError && rows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={columns.length} className="h-24">
                      {vazio}
                    </TableCell>
                  </TableRow>
                )}

                {!isLoading &&
                  !isError &&
                  rows.map((row) => (
                    <TableRow key={getRowId(row)} className="even:bg-muted/40">
                      {columns.map((col) => (
                        <TableCell key={col.key} className={col.className}>
                          {col.render(row)}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </div>

          {/* Tablet e celular: cards */}
          <div aria-busy={estadoDeRecarga} className={cn('space-y-3 lg:hidden', esmaecer)}>
            {isLoading &&
              Array.from({ length: 4 }).map((_, i) => (
                <div key={`skc-${i}`} className="rounded-lg border bg-card p-4">
                  <Skeleton className="h-5 w-40" />
                  <div className="mt-3 space-y-2">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-2/3" />
                  </div>
                </div>
              ))}

            {!isLoading && isError && <ErroCarga mensagem={errorMessage} />}

            {!isLoading && !isError && rows.length === 0 && (
              <div className="rounded-lg border p-6">{vazio}</div>
            )}

            {!isLoading &&
              !isError &&
              rows.map((row) => (
                <div
                  key={getRowId(row)}
                  className="rounded-lg border bg-card p-4 text-card-foreground"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 font-medium">{titleCol?.render(row)}</div>
                    {actionsCol && (
                      <div className="-mt-1 -mr-2 shrink-0">{actionsCol.render(row)}</div>
                    )}
                  </div>

                  {fieldCols.length > 0 && (
                    <dl className="mt-3 space-y-1.5 text-sm">
                      {fieldCols.map((col) => (
                        <div key={col.key} className="flex items-baseline justify-between gap-3">
                          <dt className="shrink-0 text-muted-foreground">
                            {col.cardLabel ?? col.header}
                          </dt>
                          <dd
                            className={cn(
                              'min-w-0 text-right',
                              col.quebrarNoCard ? 'text-pretty break-words' : 'truncate',
                            )}
                          >
                            {col.render(row)}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>
              ))}
          </div>
        </>
      )}

      {meta && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span aria-live="polite">
            {meta.total} resultado{meta.total === 1 ? '' : 's'}
          </span>
          {meta.totalPages > 1 && (
            <div className="flex items-center gap-2">
              <span>
                Página {meta.page} de {meta.totalPages}
              </span>
              <Button
                variant="outline"
                size="icon"
                className="size-8"
                disabled={meta.page <= 1}
                onClick={() => setPage(meta.page - 1)}
                aria-label="Página anterior"
              >
                <ChevronLeft className="size-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="size-8"
                disabled={meta.page >= meta.totalPages}
                onClick={() => setPage(meta.page + 1)}
                aria-label="Próxima página"
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * Ordenação para o modo card (tablet e celular), onde não há cabeçalhos
 * clicáveis. Só aparece abaixo de `lg` e se houver colunas ordenáveis.
 */
function MobileSort<T>({ columns, controls }: { columns: Column<T>[]; controls: ListControls }) {
  const sortable = columns.filter((c) => c.sortable)
  const primeira = sortable[0]
  if (!primeira) return null

  const { query, toggleSort } = controls
  const current = query.sort ?? primeira.key

  return (
    <div className="flex items-center gap-1 lg:hidden">
      <Select
        value={current}
        onValueChange={(field) => {
          if (field !== query.sort) toggleSort(field)
        }}
      >
        <SelectTrigger className="w-auto min-w-36" aria-label="Ordenar por">
          <SelectValue placeholder="Ordenar por" />
        </SelectTrigger>
        <SelectContent>
          {sortable.map((c) => (
            <SelectItem key={c.key} value={c.key}>
              {c.header}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        variant="outline"
        size="icon"
        className="size-9 shrink-0"
        onClick={() => toggleSort(current)}
        aria-label={query.order === 'asc' ? 'Ordem crescente' : 'Ordem decrescente'}
      >
        <SortIcon active order={query.order} />
      </Button>
    </div>
  )
}

function ariaSort(active: boolean, order: 'asc' | 'desc'): 'ascending' | 'descending' | 'none' {
  if (!active) return 'none'
  return order === 'asc' ? 'ascending' : 'descending'
}

function SortIcon({ active, order }: { active: boolean; order: 'asc' | 'desc' }) {
  if (!active) return <ArrowUpDown aria-hidden="true" className="size-3.5 opacity-50" />
  return order === 'asc' ? (
    <ArrowUp aria-hidden="true" className="size-3.5" />
  ) : (
    <ArrowDown aria-hidden="true" className="size-3.5" />
  )
}

/**
 * Vazio de verdade (primeiro uso, com a ação de criar) ou só o filtro sem
 * resultado (com "Limpar busca e filtros"): são situações diferentes.
 */
function EstadoVazio({
  filtrado,
  mensagem,
  acao,
  onLimpar,
}: {
  filtrado: boolean
  mensagem: string
  acao?: ReactNode
  onLimpar: () => void
}) {
  if (filtrado) {
    return (
      <EmptyState
        icon={SearchX}
        title="Nada encontrado"
        description="Nada encontrado com a busca ou os filtros atuais."
        action={
          <Button variant="outline" size="sm" onClick={onLimpar}>
            Limpar busca e filtros
          </Button>
        }
        className="py-2"
      />
    )
  }
  return <EmptyState icon={Inbox} title={mensagem} action={acao} className="py-2" />
}

/** Atraso entre a última tecla e a busca no servidor. */
const ATRASO_BUSCA_MS = 350

/**
 * Campo de busca com debounce. O valor digitado é estado local; o `onChange`
 * só é agendado por um efeito, e quando a busca muda por fora ("Limpar busca e
 * filtros", histórico do navegador) o campo acompanha ajustando o estado durante o render.
 */
function SearchInput({
  initial,
  placeholder,
  onChange,
}: {
  initial: string
  placeholder: string
  onChange: (value: string) => void
}) {
  const [value, setValue] = useState(initial)
  const [initialAnterior, setInitialAnterior] = useState(initial)
  // último valor que este campo enviou; um `initial` diferente dele veio de fora
  const [ultimoEmitido, setUltimoEmitido] = useState(initial)

  if (initial !== initialAnterior) {
    setInitialAnterior(initial)
    setValue(valorAposMudancaDeInitial(value, initial, ultimoEmitido))
  }

  useEffect(() => {
    if (value === initial) return
    const id = setTimeout(() => {
      setUltimoEmitido(value)
      onChange(value)
    }, ATRASO_BUSCA_MS)
    return () => clearTimeout(id)
  }, [value, initial, onChange])

  return (
    // `min-w-48`: sem piso, o campo encolhe até virar um talo quando a toolbar
    // tem filtros; com ele os filtros quebram para a linha de baixo.
    // no celular a busca ocupa a linha inteira: o placeholder não corta (F3-UI-07)
    <div className="relative max-w-sm min-w-48 flex-1 basis-full sm:basis-0">
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        aria-label="Buscar"
        className="pl-8"
      />
    </div>
  )
}
