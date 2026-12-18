import { ClipboardPlus, Eye } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ROTULO_STATUS_CONTAGEM, STATUS_CONTAGEM, type ContagemResumo } from '@becas/shared'
import {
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
import {
  NovaContagemDialog,
  StatusContagemBadge,
  descreverEscopo,
  divergenciasDaLista,
  progressoDaLista,
  tituloDaContagem,
  useContagens,
} from '@/features/estoque'
import { formatarDataHora } from '@/lib/formato'

const FILTROS = ['status'] as const

const OPCOES_STATUS: FilterOption[] = [
  { value: TODOS, label: 'Todos os status' },
  ...STATUS_CONTAGEM.map((s) => ({ value: s, label: ROTULO_STATUS_CONTAGEM[s] })),
]

export function InventariosPage() {
  const navegar = useNavigate()
  const controls = useListQuery({ filtros: FILTROS, sort: 'numero', order: 'desc' })
  const { data, isLoading, isError, isFetching } = useContagens({
    ...controls.query,
    ...controls.filters,
  })
  const [novaAberta, setNovaAberta] = useState(false)

  const colunas: Column<ContagemResumo>[] = [
    {
      key: 'numero',
      header: 'Contagem',
      sortable: true,
      render: (c) => (
        <Link
          to={`/estoque/inventarios/${c.id}`}
          className="font-medium underline-offset-4 hover:underline"
        >
          {tituloDaContagem(c.numero)}
        </Link>
      ),
    },
    {
      key: 'escopo',
      header: 'Escopo',
      render: (c) => <span className="break-words">{descreverEscopo(c.escopo)}</span>,
    },
    { key: 'status', header: 'Status', render: (c) => <StatusContagemBadge status={c.status} /> },
    {
      key: 'abertaEm',
      header: 'Aberta em',
      sortable: true,
      render: (c) => (
        <span className="flex flex-col">
          <span>{formatarDataHora(c.abertaEm)}</span>
          <span className="text-xs text-muted-foreground">por {c.abertaPor.nome}</span>
        </span>
      ),
    },
    {
      key: 'progresso',
      header: 'Progresso',
      // frase curta que quebra linha: não empurra as colunas nem trunca no card (F3-INVENTARIO-04)
      className: 'min-w-36 max-w-56 whitespace-normal',
      quebrarNoCard: true,
      render: (c) => (
        <span className={c.progresso === undefined ? 'text-muted-foreground' : undefined}>
          {progressoDaLista(c)}
        </span>
      ),
    },
    {
      key: 'divergencias',
      header: 'Divergências',
      className: 'tabular-nums',
      render: (c) => divergenciasDaLista(c),
    },
    {
      key: 'actions',
      header: 'Ações',
      className: 'text-right',
      render: (c) => (
        <RowActions
          actions={[
            {
              tipo: 'visualizar',
              label: `Abrir a ${tituloDaContagem(c.numero).toLowerCase()}`,
              icon: Eye,
              onClick: () => void navegar(`/estoque/inventarios/${c.id}`),
            },
          ]}
        />
      ),
    },
  ]

  const botaoNova = (
    <Button type="button" onClick={() => setNovaAberta(true)}>
      <ClipboardPlus aria-hidden />
      Nova contagem
    </Button>
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventários"
        description="Contagens físicas conferidas contra o sistema. O estoque só muda quando o administrador aprova."
        actions={botaoNova}
      />
      <DataList<ContagemResumo>
        controls={controls}
        columns={colunas}
        result={data}
        isLoading={isLoading}
        isFetching={isFetching}
        isError={isError}
        getRowId={(c) => c.id}
        searchPlaceholder="Buscar por número, local ou tipo"
        emptyMessage={
          controls.filtrado
            ? 'Nenhuma contagem com estes filtros.'
            : 'Nenhuma contagem ainda. Abra a primeira para conferir o almoxarifado.'
        }
        emptyAction={controls.filtrado ? undefined : botaoNova}
        errorMessage="Não foi possível carregar as contagens."
        filters={
          <FilterSelect
            placeholder="Status"
            value={controls.filters.status ?? TODOS}
            onChange={(v) => controls.setFilter('status', v === TODOS ? undefined : v)}
            options={OPCOES_STATUS}
          />
        }
      />
      <NovaContagemDialog aberto={novaAberta} onOpenChange={setNovaAberta} />
    </div>
  )
}
