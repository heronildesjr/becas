import { Pencil, Plus, SwatchBook, ToggleLeft, ToggleRight } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import type { Modelo } from '@becas/shared'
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
import {
  ConfirmarDesativacao,
  ModeloFormDialog,
  OPCOES_SITUACAO,
  SituacaoBadge,
  TODOS,
  alterarSituacao,
  useAtualizarModelo,
  useModelos,
  useTodosTipos,
  usePodeEscrever,
} from '@/features/catalogo'

const FILTROS = ['tipoPecaId', 'ativo'] as const

export function ModelosPage() {
  const controls = useListQuery({ filtros: FILTROS, sort: 'nome' })
  const { data, isLoading, isError } = useModelos({ ...controls.query, ...controls.filters })
  const atualizar = useAtualizarModelo()
  const tiposFiltro = useTodosTipos()
  const pode = usePodeEscrever('modelos')
  const navegar = useNavigate()

  const [formAberto, setFormAberto] = useState(false)
  const [formAlvo, setFormAlvo] = useState<'criar' | Modelo>('criar')
  const [desativando, setDesativando] = useState<Modelo | null>(null)

  function abrirForm(alvo: 'criar' | Modelo) {
    setFormAlvo(alvo)
    setFormAberto(true)
  }

  function mudarSituacao(modelo: Modelo, ativo: boolean) {
    void alterarSituacao({
      executar: (valor) => atualizar.mutateAsync({ id: modelo.id, dados: { ativo: valor } }),
      ativo,
      rotulo: 'Modelo',
      feminino: false,
    })
  }

  const opcoesTipo: FilterOption[] = [
    { value: TODOS, label: 'Todos os tipos de peça' },
    ...tiposFiltro.map((t) => ({ value: t.id, label: t.nome })),
  ]

  const colunas: Column<Modelo>[] = [
    {
      key: 'nome',
      header: 'Nome',
      sortable: true,
      render: (m) => (
        <div className="min-w-0">
          <span className="font-medium">{m.nome}</span>
          {m.descricao && (
            <p className="max-w-md truncate text-xs text-muted-foreground" title={m.descricao}>
              {m.descricao}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'tipo',
      header: 'Tipo de peça',
      sortable: true,
      render: (m) => (
        <span>
          {m.tipoPeca.nome}
          {!m.tipoPeca.ativo && <span className="text-muted-foreground"> (inativo)</span>}
        </span>
      ),
    },
    {
      key: 'variantes',
      header: 'Variantes',
      render: (m) => (
        <Link
          to={`/catalogo/variantes?modeloId=${m.id}`}
          className="inline-flex min-h-6 min-w-6 items-center justify-center underline decoration-muted-foreground/50 underline-offset-4 hover:decoration-current focus-visible:decoration-current"
          aria-label={`${m.totalVariantes} ${m.totalVariantes === 1 ? 'variante' : 'variantes'} de ${m.nome}`}
        >
          {m.totalVariantes}
        </Link>
      ),
    },
    {
      key: 'situacao',
      header: 'Situação',
      render: (m) => (
        <SituacaoBadge ativo={m.ativo} inativoPor={m.tipoPeca.ativo ? [] : ['tipo de peça']} />
      ),
    },
    {
      key: 'actions',
      header: 'Ações',
      className: 'text-right',
      render: (m) => (
        <RowActions
          actions={[
            {
              tipo: 'visualizar',
              label: `Ver variantes de ${m.nome}`,
              icon: SwatchBook,
              onClick: () => void navegar(`/catalogo/variantes?modeloId=${m.id}`),
            },
            {
              tipo: 'editar',
              label: `Editar ${m.nome}`,
              icon: Pencil,
              hidden: !pode,
              onClick: () => abrirForm(m),
            },
            m.ativo
              ? {
                  tipo: 'alternar',
                  label: `Desativar ${m.nome}`,
                  icon: ToggleRight,
                  destructive: true,
                  hidden: !pode,
                  onClick: () => setDesativando(m),
                }
              : {
                  tipo: 'alternar',
                  label: `Ativar ${m.nome}`,
                  icon: ToggleLeft,
                  hidden: !pode,
                  onClick: () => mudarSituacao(m, true),
                },
          ]}
        />
      ),
    },
  ]

  const botaoNovo = (
    <Button onClick={() => abrirForm('criar')}>
      <Plus aria-hidden />
      Novo modelo
    </Button>
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Modelos"
        description="Desenhos de cada tipo de peça"
        actions={pode ? botaoNovo : undefined}
      />

      <DataList<Modelo>
        controls={controls}
        columns={colunas}
        result={data}
        isLoading={isLoading}
        isError={isError}
        getRowId={(m) => m.id}
        searchPlaceholder="Buscar modelo"
        emptyMessage="Nenhum modelo cadastrado."
        errorMessage="Não foi possível carregar os modelos."
        emptyAction={pode ? botaoNovo : undefined}
        filters={
          <>
            <FilterSelect
              placeholder="Tipo de peça"
              value={controls.filters.tipoPecaId ?? TODOS}
              onChange={(v) => controls.setFilter('tipoPecaId', v === TODOS ? undefined : v)}
              options={opcoesTipo}
            />
            <FilterSelect
              placeholder="Situação"
              value={controls.filters.ativo ?? TODOS}
              onChange={(v) => controls.setFilter('ativo', v === TODOS ? undefined : v)}
              options={OPCOES_SITUACAO}
            />
          </>
        }
      />

      {pode && (
        <ModeloFormDialog
          aberto={formAberto}
          alvo={formAlvo}
          tipoPecaIdInicial={controls.filters.tipoPecaId}
          onOpenChange={setFormAberto}
        />
      )}

      <ConfirmarDesativacao
        aberto={desativando !== null}
        titulo={`Desativar ${desativando?.nome ?? 'o modelo'}?`}
        descricao="As variantes deste modelo deixam de aparecer nas escolhas, mas nada é apagado. Modelos usados em kits ativos não podem ser desativados. Dá para ativar de novo depois."
        onConfirmar={() => {
          if (desativando) mudarSituacao(desativando, false)
        }}
        onOpenChange={(aberto) => {
          if (!aberto) setDesativando(null)
        }}
      />
    </div>
  )
}
