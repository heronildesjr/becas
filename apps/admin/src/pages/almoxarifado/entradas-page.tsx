import { Eye, FileUp, PackagePlus, Printer } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { formatarCentavos, ROTULO_TIPO_LOTE, TIPOS_LOTE, type LoteResumo } from '@becas/shared'
import {
  Badge,
  Button,
  DataList,
  FilterSelect,
  PageHeader,
  RowActions,
  useListQuery,
  type Column,
  type FilterOption,
} from '@becas/ui'
import { TODOS } from '@/features/catalogo'
import { formatarDataCivil, pluralizar, useFornecedores, useLotes } from '@/features/almoxarifado'

const FILTROS = ['tipo', 'fornecedorId'] as const

const OPCOES_TIPO: FilterOption[] = [
  { value: TODOS, label: 'Todos os tipos' },
  ...TIPOS_LOTE.map((t) => ({ value: t, label: ROTULO_TIPO_LOTE[t] })),
]

const PARAMS_FORNECEDORES = { pageSize: 100, sort: 'nome' }

export function EntradasPage() {
  const navegar = useNavigate()
  const controls = useListQuery({ filtros: FILTROS, sort: 'numero', order: 'desc' })
  const { data, isLoading, isError, isFetching } = useLotes({
    ...controls.query,
    ...controls.filters,
  })
  const { data: fornecedores } = useFornecedores(PARAMS_FORNECEDORES)
  const opcoesFornecedor: FilterOption[] = [
    { value: TODOS, label: 'Todos os fornecedores' },
    ...(fornecedores?.data ?? []).map((f) => ({ value: f.id, label: f.nome })),
  ]

  const colunas: Column<LoteResumo>[] = [
    {
      key: 'numero',
      header: 'Lote',
      sortable: true,
      render: (l) => (
        <Link
          to={`/almoxarifado/entradas/${l.id}`}
          className="font-medium underline-offset-4 hover:underline"
        >
          Lote {l.numero}
        </Link>
      ),
    },
    { key: 'data', header: 'Data', sortable: true, render: (l) => formatarDataCivil(l.data) },
    {
      key: 'tipo',
      header: 'Tipo',
      render: (l) => <Badge variant="outline">{ROTULO_TIPO_LOTE[l.tipo]}</Badge>,
    },
    { key: 'fornecedor', header: 'Fornecedor', render: (l) => l.fornecedor?.nome ?? '-' },
    {
      key: 'pecas',
      header: 'Peças',
      render: (l) => (
        <span className="flex flex-col">
          <span>{l.totalPecas}</span>
          <span className="text-xs text-muted-foreground">
            {pluralizar(l.totalUnidades, 'unidade', 'unidades')}, {l.totalPecas - l.totalUnidades}{' '}
            em saldo
          </span>
        </span>
      ),
    },
    { key: 'custo', header: 'Custo total', render: (l) => formatarCentavos(l.custoTotal) },
    { key: 'lancou', header: 'Lançado por', render: (l) => l.criadoPor.nome },
    {
      key: 'actions',
      header: 'Ações',
      className: 'text-right',
      render: (l) => (
        <RowActions
          actions={[
            {
              tipo: 'visualizar',
              label: `Abrir o lote ${l.numero}`,
              icon: Eye,
              onClick: () => void navegar(`/almoxarifado/entradas/${l.id}`),
            },
            {
              tipo: 'extra',
              label: `Imprimir etiquetas do lote ${l.numero}`,
              icon: Printer,
              hidden: l.totalUnidades === 0,
              onClick: () => void navegar(`/almoxarifado/etiquetas?loteId=${l.id}`),
            },
          ]}
        />
      ),
    },
  ]

  const botaoNova = (
    <Button asChild>
      <Link to="/almoxarifado/entradas/nova">
        <PackagePlus aria-hidden />
        Nova entrada
      </Link>
    </Button>
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Entradas"
        description="Lotes de compra e de acervo que deram entrada no almoxarifado"
        actions={
          <>
            <Button asChild variant="outline">
              <Link to="/almoxarifado/entradas/importar">
                <FileUp aria-hidden />
                Importar CSV
              </Link>
            </Button>
            {botaoNova}
          </>
        }
      />

      <DataList<LoteResumo>
        controls={controls}
        columns={colunas}
        result={data}
        isLoading={isLoading}
        isFetching={isFetching}
        isError={isError}
        getRowId={(l) => l.id}
        searchPlaceholder="Buscar por número ou observação"
        emptyMessage="Nenhuma entrada ainda. Dê entrada no primeiro lote."
        errorMessage="Não foi possível carregar as entradas."
        emptyAction={botaoNova}
        filters={
          <>
            <FilterSelect
              placeholder="Tipo"
              value={controls.filters.tipo ?? TODOS}
              onChange={(v) => controls.setFilter('tipo', v === TODOS ? undefined : v)}
              options={OPCOES_TIPO}
            />
            <FilterSelect
              placeholder="Fornecedor"
              value={controls.filters.fornecedorId ?? TODOS}
              onChange={(v) => controls.setFilter('fornecedorId', v === TODOS ? undefined : v)}
              options={opcoesFornecedor}
            />
          </>
        }
      />
    </div>
  )
}
