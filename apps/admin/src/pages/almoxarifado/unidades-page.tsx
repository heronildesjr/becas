import {
  ArrowLeftRight,
  ClipboardCheck,
  Eye,
  ListFilter,
  PackagePlus,
  Printer,
  X,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import {
  CONDICOES,
  ROTULO_CONDICAO,
  ROTULO_STATUS,
  STATUS_UNIDADE,
  rotuloCaminho,
  type UnidadeResumo,
} from '@becas/shared'
import {
  Badge,
  Button,
  DataList,
  ExportarCsvButton,
  FilterSelect,
  Input,
  Label,
  PageHeader,
  Popover,
  PopoverContent,
  PopoverTrigger,
  RowActions,
  Switch,
  useListQuery,
  type Column,
  type FilterOption,
} from '@becas/ui'
import { useAuth } from '@/features/auth'
import { TODOS, useTodasGrades, useTodosModelos, useTodosTipos } from '@/features/catalogo'
import {
  exportarUnidades,
  CondicaoBadge,
  FILTROS_UNIDADES,
  StatusBadge,
  TEXTO_BAIXADAS,
  acoesDaUnidade,
  contarFiltrosDoPopover,
  filtrosSaneados,
  selosDeFiltros,
  useAcoesDeMovimento,
  useLocais,
  useLote,
  usePodeNoAlmoxarifado,
  useUnidades,
} from '@/features/almoxarifado'

const SEM_FILTRO_DE_TIPO = TODOS

function PecaCelula({ u }: { u: UnidadeResumo }) {
  return (
    <span className="flex flex-col">
      <span className="font-medium">{u.variante.modelo.nome}</span>
      <span className="text-xs text-muted-foreground">
        {u.variante.tamanho.rotulo} · {u.variante.cor}
      </span>
    </span>
  )
}

function LocalCelula({ u }: { u: UnidadeResumo }) {
  if (!u.local) return <span className="text-muted-foreground">-</span>
  const niveis = u.local.caminho.split(' > ')
  const ultimo = niveis[niveis.length - 1] ?? u.local.caminho
  const antes = niveis.slice(0, -1)
  return (
    <span className="flex flex-col">
      <span className="font-medium">{ultimo}</span>
      {antes.length > 0 && (
        <span className="text-xs text-muted-foreground">{rotuloCaminho(antes)}</span>
      )}
    </span>
  )
}

export function UnidadesPage() {
  const navegar = useNavigate()
  const controls = useListQuery({ filtros: FILTROS_UNIDADES, sort: 'codigo' })
  const filtros = filtrosSaneados(controls.filters)
  const { data, isLoading, isError, isFetching } = useUnidades({ ...controls.query, ...filtros })
  const podeOperar = usePodeNoAlmoxarifado('operar')
  const { usuario } = useAuth()
  const { abrir, dialogos } = useAcoesDeMovimento()
  const podeLerEntradas = usePodeNoAlmoxarifado('lerEntradas')
  const tipos = useTodosTipos()
  const modelos = useTodosModelos()
  const { itens: grades } = useTodasGrades()
  const { data: locais = [] } = useLocais()
  const { data: lote } = useLote(podeLerEntradas ? filtros.loteId : undefined)

  const { setFilter } = controls
  const tamanhos = grades.flatMap((g) =>
    g.tamanhos.map((t) => ({ id: t.id, rotulo: `${t.rotulo} (${g.nome})` })),
  )
  const modelosVisiveis = filtros.tipoPecaId
    ? modelos.filter((m) => m.tipoPeca.id === filtros.tipoPecaId)
    : modelos

  const opcoesTipo: FilterOption[] = [
    { value: SEM_FILTRO_DE_TIPO, label: 'Todos os tipos de peça' },
    ...tipos.map((t) => ({ value: t.id, label: t.nome })),
  ]
  const opcoesStatus: FilterOption[] = [
    { value: TODOS, label: 'Todos (sem baixadas)' },
    ...STATUS_UNIDADE.map((s) => ({ value: s, label: ROTULO_STATUS[s] })),
  ]
  const opcoesCondicao: FilterOption[] = [
    { value: TODOS, label: 'Todas as condições' },
    ...CONDICOES.map((c) => ({ value: c, label: ROTULO_CONDICAO[c] })),
  ]
  const opcoesModelo: FilterOption[] = [
    { value: TODOS, label: 'Todos os modelos' },
    ...modelosVisiveis.map((m) => ({ value: m.id, label: m.nome })),
  ]
  const opcoesTamanho: FilterOption[] = [
    { value: TODOS, label: 'Todos os tamanhos' },
    ...tamanhos.map((t) => ({ value: t.id, label: t.rotulo })),
  ]
  const opcoesLocal: FilterOption[] = [
    { value: TODOS, label: 'Todos os locais' },
    ...locais.map((l) => ({ value: l.id, label: rotuloCaminho(l.caminho) })),
  ]
  const selos = selosDeFiltros(filtros, { locais, numeroDoLote: lote?.numero })
  const ativosNoPopover = contarFiltrosDoPopover(filtros)

  const colunas: Column<UnidadeResumo>[] = [
    {
      key: 'codigo',
      header: 'Código',
      sortable: true,
      render: (u) => (
        <Link
          to={`/almoxarifado/unidades/${u.id}`}
          className="font-mono font-medium underline-offset-4 hover:underline"
        >
          {u.codigo}
        </Link>
      ),
    },
    { key: 'modelo', header: 'Peça', sortable: true, render: (u) => <PecaCelula u={u} /> },
    {
      key: 'condicao',
      header: 'Condição',
      sortable: true,
      render: (u) => <CondicaoBadge condicao={u.condicao} />,
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (u) => <StatusBadge status={u.status} />,
    },
    { key: 'local', header: 'Local', render: (u) => <LocalCelula u={u} /> },
    {
      key: 'usos',
      header: 'Usos',
      sortable: true,
      render: (u) => (
        <span className="flex flex-wrap items-center gap-1.5">
          {u.usos}
          {u.reavaliacao.pendente && <Badge variant="warning">Reavaliar</Badge>}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Ações',
      className: 'text-right',
      render: (u) => (
        <RowActions
          actions={[
            {
              tipo: 'visualizar',
              label: `Abrir a unidade ${u.codigo}`,
              icon: Eye,
              onClick: () => void navegar(`/almoxarifado/unidades/${u.id}`),
            },
            ...(podeOperar
              ? [
                  ...acoesDaUnidade(u, usuario?.papel)
                    .filter(
                      (a) => a.tipo === 'TRANSFERENCIA_LOCAL' || a.tipo === 'MUDANCA_CONDICAO',
                    )
                    .map((a) => ({
                      tipo: 'extra' as const,
                      label: `${a.rotulo}: ${u.codigo}`,
                      icon: a.tipo === 'TRANSFERENCIA_LOCAL' ? ArrowLeftRight : ClipboardCheck,
                      onClick: () => abrir(a.tipo, u),
                    })),
                  ...(u.status === 'BAIXADA'
                    ? []
                    : [
                        {
                          tipo: 'extra' as const,
                          label: `Imprimir a etiqueta de ${u.codigo}`,
                          icon: Printer,
                          onClick: () =>
                            void navegar(`/almoxarifado/etiquetas?codigos=${u.codigo}`),
                        },
                      ]),
                ]
              : []),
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

  const maisFiltros = (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline">
          <ListFilter aria-hidden />
          Mais filtros
          {ativosNoPopover > 0 && (
            <Badge variant="secondary" aria-label={`${ativosNoPopover} ativos`}>
              {ativosNoPopover}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        collisionPadding={16}
        aria-label="Mais filtros"
        className="w-80 space-y-4 p-4"
      >
        <div className="space-y-1.5">
          <Label htmlFor="filtro-modelo">Modelo</Label>
          <FilterSelect
            id="filtro-modelo"
            className="w-full"
            placeholder="Modelo"
            value={filtros.modeloId ?? TODOS}
            onChange={(v) => setFilter('modeloId', v === TODOS ? undefined : v)}
            options={opcoesModelo}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="filtro-tamanho">Tamanho</Label>
          <FilterSelect
            id="filtro-tamanho"
            className="w-full"
            placeholder="Tamanho"
            value={filtros.tamanhoId ?? TODOS}
            onChange={(v) => setFilter('tamanhoId', v === TODOS ? undefined : v)}
            options={opcoesTamanho}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="filtro-local">Local</Label>
          <FilterSelect
            id="filtro-local"
            className="w-full"
            placeholder="Local"
            value={filtros.localId ?? TODOS}
            onChange={(v) => setFilter('localId', v === TODOS ? undefined : v)}
            options={opcoesLocal}
          />
          <p className="text-xs text-muted-foreground">Inclui o que está dentro do local.</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="filtro-cor">Cor</Label>
          <Input
            key={filtros.cor ?? ''}
            id="filtro-cor"
            defaultValue={filtros.cor ?? ''}
            placeholder="Ex.: Preto"
            autoComplete="off"
            onBlur={(e) => setFilter('cor', e.target.value.trim() || undefined)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') setFilter('cor', e.currentTarget.value.trim() || undefined)
            }}
          />
        </div>
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="filtro-pendentes">Só pendentes de reavaliação</Label>
          <Switch
            id="filtro-pendentes"
            checked={filtros.reavaliacao === 'true'}
            onCheckedChange={(ligado) => setFilter('reavaliacao', ligado ? 'true' : undefined)}
          />
        </div>
      </PopoverContent>
    </Popover>
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Unidades"
        description="Peças com etiqueta: cada uma tem condição, local e histórico próprios"
        actions={
          <>
            <ExportarCsvButton
              nomeArquivo="unidades"
              gerar={() => exportarUnidades({ ...controls.query, ...filtros })}
            />
            {podeOperar && botaoNova}
          </>
        }
      />

      <div className="space-y-2">
        <DataList<UnidadeResumo>
          controls={controls}
          columns={colunas}
          result={data}
          isLoading={isLoading}
          isFetching={isFetching}
          isError={isError}
          getRowId={(u) => u.id}
          searchPlaceholder="Buscar por código, modelo ou cor"
          emptyMessage={
            controls.filtrado
              ? 'Nada encontrado com estes filtros.'
              : 'Nenhuma unidade ainda. Dê entrada no primeiro lote.'
          }
          errorMessage="Não foi possível carregar as unidades."
          emptyAction={podeOperar && !controls.filtrado ? botaoNova : undefined}
          filters={
            <>
              <FilterSelect
                placeholder="Tipo de peça"
                value={filtros.tipoPecaId ?? SEM_FILTRO_DE_TIPO}
                onChange={(v) => {
                  setFilter('tipoPecaId', v === SEM_FILTRO_DE_TIPO ? undefined : v)
                  const modelo = modelos.find((m) => m.id === filtros.modeloId)
                  if (modelo && v !== SEM_FILTRO_DE_TIPO && modelo.tipoPeca.id !== v) {
                    setFilter('modeloId', undefined)
                  }
                }}
                options={opcoesTipo}
              />
              <FilterSelect
                placeholder="Status"
                value={filtros.status ?? TODOS}
                onChange={(v) => setFilter('status', v === TODOS ? undefined : v)}
                options={opcoesStatus}
              />
              <FilterSelect
                placeholder="Condição"
                value={filtros.condicao ?? TODOS}
                onChange={(v) => setFilter('condicao', v === TODOS ? undefined : v)}
                options={opcoesCondicao}
              />
              {maisFiltros}
            </>
          }
        />
        {filtros.status === undefined && (
          <p className="text-xs text-muted-foreground">{TEXTO_BAIXADAS}</p>
        )}
        {selos.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label="Filtros ligados">
            {selos.map((selo) => (
              <li key={selo.chave}>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={selo.remover}
                  onClick={() => setFilter(selo.chave, undefined)}
                >
                  {selo.rotulo}
                  <X aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {dialogos}
    </div>
  )
}
