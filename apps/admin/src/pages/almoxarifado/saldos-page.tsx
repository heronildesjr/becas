import { ArrowLeftRight, Eye } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { ROTULO_CONDICAO, rotuloCaminho, type Condicao, type SaldoDaVariante } from '@becas/shared'
import {
  DataList,
  ExportarCsvButton,
  FilterSelect,
  Label,
  PageHeader,
  RowActions,
  Switch,
  useListQuery,
  type Column,
  type FilterOption,
} from '@becas/ui'
import { TODOS, useTodosTipos } from '@/features/catalogo'
import {
  exportarSaldos,
  FILTROS_SALDOS,
  condicoesPresentes,
  paramsDeSaldos,
  saldosFiltrados,
  useLocais,
  usePodeNoAlmoxarifado,
  useSaldos,
} from '@/features/almoxarifado'

function numero(valor: number) {
  return valor > 0 ? (
    <span className="tabular-nums">{valor}</span>
  ) : (
    <span className="text-muted-foreground">-</span>
  )
}

export function SaldosPage() {
  const navegar = useNavigate()
  const controls = useListQuery({ filtros: FILTROS_SALDOS, sort: 'modelo' })
  const params = paramsDeSaldos(controls.filters)
  const { data, isLoading, isError, isFetching } = useSaldos({ ...controls.query, ...params })
  const podeOperar = usePodeNoAlmoxarifado('operar')
  const tipos = useTodosTipos().filter((t) => t.rastreio === 'QUANTIDADE')
  const { data: locais = [] } = useLocais()
  const { setFilter } = controls
  const filtrado = saldosFiltrados(controls.filters, controls.query.q ?? '')

  const opcoesTipo: FilterOption[] = [
    { value: TODOS, label: 'Todos os tipos de peça' },
    ...tipos.map((t) => ({ value: t.id, label: t.nome })),
  ]
  const opcoesLocal: FilterOption[] = [
    { value: TODOS, label: 'Todos os locais' },
    ...locais.map((l) => ({ value: l.id, label: rotuloCaminho(l.caminho) })),
  ]

  const presentes: Condicao[] = condicoesPresentes(data?.data ?? [])

  const colunas: Column<SaldoDaVariante>[] = [
    {
      key: 'modelo',
      header: 'Peça',
      sortable: true,
      render: (s) => (
        <span className="flex flex-col">
          <Link
            to={`/almoxarifado/saldos/${s.variante.id}`}
            className="font-medium underline-offset-4 hover:underline"
          >
            {s.variante.rotulo}
          </Link>
          <span className="text-xs text-muted-foreground">{s.variante.tipoPeca.nome}</span>
        </span>
      ),
    },
    {
      key: 'emEstoque',
      header: 'Em estoque',
      className: 'text-right',
      render: (s) => <span className="font-semibold tabular-nums">{s.emEstoque}</span>,
    },
    ...presentes.map<Column<SaldoDaVariante>>((condicao) => ({
      key: `condicao-${condicao}`,
      header: ROTULO_CONDICAO[condicao],
      className: 'text-right',
      render: (s) => numero(s.porCondicao[condicao] ?? 0),
    })),
    {
      key: 'em-uso',
      header: 'Em uso',
      className: 'text-right',
      render: (s) => numero(s.fora.EM_USO),
    },
    {
      key: 'higienizacao',
      header: 'Higienização',
      className: 'text-right',
      render: (s) => numero(s.fora.HIGIENIZACAO),
    },
    {
      key: 'manutencao',
      header: 'Manutenção',
      className: 'text-right',
      render: (s) => numero(s.fora.MANUTENCAO),
    },
    {
      key: 'actions',
      header: 'Ações',
      className: 'text-right',
      render: (s) => (
        <RowActions
          actions={[
            {
              tipo: 'visualizar',
              label: `Abrir o saldo de ${s.variante.rotulo}`,
              icon: Eye,
              onClick: () => void navegar(`/almoxarifado/saldos/${s.variante.id}`),
            },
            ...(podeOperar
              ? [
                  {
                    tipo: 'extra' as const,
                    label: `Movimentar as peças de ${s.variante.rotulo}`,
                    icon: ArrowLeftRight,
                    onClick: () => void navegar(`/almoxarifado/saldos/${s.variante.id}`),
                  },
                ]
              : []),
          ]}
        />
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Saldos"
        description="Peças sem etiqueta, controladas por quantidade (as com etiqueta ficam em Unidades)"
        actions={
          <ExportarCsvButton
            nomeArquivo="saldos"
            gerar={() => exportarSaldos({ ...controls.query, ...params })}
          />
        }
      />
      <DataList<SaldoDaVariante>
        controls={controls}
        columns={colunas}
        result={data}
        isLoading={isLoading}
        isFetching={isFetching}
        isError={isError}
        getRowId={(s) => s.variante.id}
        searchPlaceholder="Buscar por modelo, tamanho ou cor"
        emptyMessage={
          filtrado
            ? 'Nada encontrado com estes filtros.'
            : 'Nenhuma peça por quantidade em estoque. Dê entrada num lote.'
        }
        errorMessage="Não foi possível carregar os saldos."
        filters={
          <>
            <FilterSelect
              placeholder="Tipo de peça"
              value={params.tipoPecaId ?? TODOS}
              onChange={(v) => setFilter('tipoPecaId', v === TODOS ? undefined : v)}
              options={opcoesTipo}
            />
            <FilterSelect
              placeholder="Local"
              value={params.localId ?? TODOS}
              onChange={(v) => setFilter('localId', v === TODOS ? undefined : v)}
              options={opcoesLocal}
            />
            <div className="flex h-8 items-center gap-2 pointer-coarse:h-10">
              <Switch
                id="filtro-so-com-saldo"
                checked={params.comSaldo}
                onCheckedChange={(ligado) => setFilter('comSaldo', ligado ? undefined : 'false')}
              />
              <Label htmlFor="filtro-so-com-saldo">Só com saldo</Label>
            </div>
          </>
        }
      />
    </div>
  )
}
