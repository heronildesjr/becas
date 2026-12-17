import { Pencil, Plus, ToggleLeft, ToggleRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { RASTREIOS, ROTULO_CONDICAO, ROTULO_RASTREIO, type TipoPeca } from '@becas/shared'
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
import {
  ConfirmarDesativacao,
  OPCOES_SITUACAO,
  SituacaoBadge,
  TODOS,
  TipoFormDialog,
  alterarSituacao,
  descreverLimiares,
  useAtualizarTipoPeca,
  usePodeEscrever,
  useTiposPeca,
} from '@/features/catalogo'

const FILTROS = ['rastreio', 'ativo'] as const

const OPCOES_RASTREIO: FilterOption[] = [
  { value: TODOS, label: 'Todos os rastreios' },
  ...RASTREIOS.map((r) => ({ value: r, label: ROTULO_RASTREIO[r] })),
]

export function TiposPage() {
  const controls = useListQuery({ filtros: FILTROS, sort: 'nome' })
  const { data, isLoading, isError } = useTiposPeca({ ...controls.query, ...controls.filters })
  const atualizar = useAtualizarTipoPeca()
  const pode = usePodeEscrever('tipos')

  const [formAberto, setFormAberto] = useState(false)
  const [formAlvo, setFormAlvo] = useState<'criar' | TipoPeca>('criar')
  const [desativando, setDesativando] = useState<TipoPeca | null>(null)

  function abrirForm(alvo: 'criar' | TipoPeca) {
    setFormAlvo(alvo)
    setFormAberto(true)
  }

  function mudarSituacao(tipo: TipoPeca, ativo: boolean) {
    void alterarSituacao({
      executar: (valor) => atualizar.mutateAsync({ id: tipo.id, dados: { ativo: valor } }),
      ativo,
      rotulo: 'Tipo de peça',
      feminino: false,
    })
  }

  const colunas: Column<TipoPeca>[] = [
    {
      key: 'nome',
      header: 'Nome',
      sortable: true,
      render: (t) => <span className="font-medium">{t.nome}</span>,
    },
    {
      key: 'rastreio',
      header: 'Rastreio',
      sortable: true,
      render: (t) => <Badge variant="outline">{ROTULO_RASTREIO[t.rastreio]}</Badge>,
    },
    {
      key: 'grade',
      header: 'Grade',
      render: (t) => (
        <span>
          {t.grade.nome}
          {!t.grade.ativo && <span className="text-muted-foreground"> (inativa)</span>}
        </span>
      ),
    },
    {
      key: 'condicaoMinLocacao',
      header: 'Condição mínima',
      render: (t) => <Badge variant="outline">{ROTULO_CONDICAO[t.condicaoMinLocacao]}</Badge>,
    },
    {
      key: 'reavaliacao',
      header: 'Reavaliação',
      render: (t) => descreverLimiares(t.limiaresReavaliacao),
    },
    {
      key: 'modelos',
      header: 'Modelos',
      render: (t) => (
        <Link
          to={`/catalogo/modelos?tipoPecaId=${t.id}`}
          className="inline-flex min-h-6 min-w-6 items-center justify-center underline decoration-muted-foreground/50 underline-offset-4 hover:decoration-current focus-visible:decoration-current"
          aria-label={`${t.totalModelos} ${t.totalModelos === 1 ? 'modelo' : 'modelos'} de ${t.nome}`}
        >
          {t.totalModelos}
        </Link>
      ),
    },
    {
      key: 'situacao',
      header: 'Situação',
      render: (t) => <SituacaoBadge ativo={t.ativo} />,
    },
  ]
  if (pode) {
    colunas.push({
      key: 'actions',
      header: 'Ações',
      className: 'text-right',
      render: (t) => (
        <RowActions
          actions={[
            {
              tipo: 'editar',
              label: `Editar ${t.nome}`,
              icon: Pencil,
              onClick: () => abrirForm(t),
            },
            t.ativo
              ? {
                  tipo: 'alternar',
                  label: `Desativar ${t.nome}`,
                  icon: ToggleRight,
                  destructive: true,
                  onClick: () => setDesativando(t),
                }
              : {
                  tipo: 'alternar',
                  label: `Ativar ${t.nome}`,
                  icon: ToggleLeft,
                  onClick: () => mudarSituacao(t, true),
                },
          ]}
        />
      ),
    })
  }

  const botaoNovo = (
    <Button onClick={() => abrirForm('criar')}>
      <Plus aria-hidden />
      Novo tipo de peça
    </Button>
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tipos de peça"
        description="Categorias de peça e como cada uma é controlada"
        actions={pode ? botaoNovo : undefined}
      />

      <DataList<TipoPeca>
        controls={controls}
        columns={colunas}
        result={data}
        isLoading={isLoading}
        isError={isError}
        getRowId={(t) => t.id}
        searchPlaceholder="Buscar tipo de peça"
        emptyMessage="Nenhum tipo de peça cadastrado."
        errorMessage="Não foi possível carregar os tipos de peça."
        emptyAction={pode ? botaoNovo : undefined}
        filters={
          <>
            <FilterSelect
              placeholder="Rastreio"
              value={controls.filters.rastreio ?? TODOS}
              onChange={(v) => controls.setFilter('rastreio', v === TODOS ? undefined : v)}
              options={OPCOES_RASTREIO}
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

      {pode && <TipoFormDialog aberto={formAberto} alvo={formAlvo} onOpenChange={setFormAberto} />}

      <ConfirmarDesativacao
        aberto={desativando !== null}
        titulo={`Desativar ${desativando?.nome ?? 'o tipo de peça'}?`}
        descricao="Os modelos e variantes deste tipo deixam de aparecer nas escolhas, mas nada é apagado. Tipos usados em kits ativos não podem ser desativados. Dá para ativar de novo depois."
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
