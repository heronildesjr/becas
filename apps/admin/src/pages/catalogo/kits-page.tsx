import { Copy, Eye, Pencil, Plus, ToggleLeft, ToggleRight } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import type { Kit } from '@becas/shared'
import {
  Button,
  DataList,
  FilterSelect,
  PageHeader,
  RowActions,
  useListQuery,
  type Column,
} from '@becas/ui'
import {
  ConfirmarDesativacao,
  OPCOES_SITUACAO,
  SituacaoBadge,
  TODOS,
  alterarSituacao,
  descreverKit,
  useAtualizarKit,
  useKits,
  usePodeEscrever,
} from '@/features/catalogo'

const FILTROS = ['ativo'] as const

export function KitsPage() {
  const controls = useListQuery({ filtros: FILTROS, sort: 'nome' })
  const { data, isLoading, isError } = useKits({ ...controls.query, ...controls.filters })
  const atualizar = useAtualizarKit()
  const pode = usePodeEscrever('kits')
  const navegar = useNavigate()
  const [desativando, setDesativando] = useState<Kit | null>(null)

  function mudarSituacao(kit: Kit, ativo: boolean) {
    void alterarSituacao({
      executar: (valor) => atualizar.mutateAsync({ id: kit.id, dados: { ativo: valor } }),
      ativo,
      rotulo: 'Kit',
      feminino: false,
    })
  }

  const colunas: Column<Kit>[] = [
    {
      key: 'nome',
      header: 'Nome',
      sortable: true,
      render: (k) => (
        <Link
          to={`/catalogo/kits/${k.id}`}
          className="font-medium underline-offset-4 hover:underline focus-visible:underline"
        >
          {k.nome}
        </Link>
      ),
    },
    {
      key: 'composicao',
      header: 'Composição',
      render: (k) => <span className="text-muted-foreground">{descreverKit(k).resumo}</span>,
    },
    { key: 'itens', header: 'Itens', render: (k) => k.itens.length },
    { key: 'situacao', header: 'Situação', render: (k) => <SituacaoBadge ativo={k.ativo} /> },
    {
      key: 'actions',
      header: 'Ações',
      className: 'text-right',
      render: (k) => (
        <RowActions
          actions={[
            {
              tipo: 'visualizar',
              label: `Visualizar ${k.nome}`,
              icon: Eye,
              hidden: pode,
              onClick: () => void navegar(`/catalogo/kits/${k.id}`),
            },
            {
              tipo: 'editar',
              label: `Editar ${k.nome}`,
              icon: Pencil,
              hidden: !pode,
              onClick: () => void navegar(`/catalogo/kits/${k.id}`),
            },
            {
              tipo: 'duplicar',
              label: `Duplicar ${k.nome}`,
              icon: Copy,
              hidden: !pode,
              onClick: () => void navegar(`/catalogo/kits/novo?de=${k.id}`),
            },
            k.ativo
              ? {
                  tipo: 'alternar',
                  label: `Desativar ${k.nome}`,
                  icon: ToggleRight,
                  destructive: true,
                  hidden: !pode,
                  onClick: () => setDesativando(k),
                }
              : {
                  tipo: 'alternar',
                  label: `Ativar ${k.nome}`,
                  icon: ToggleLeft,
                  hidden: !pode,
                  onClick: () => mudarSituacao(k, true),
                },
          ]}
        />
      ),
    },
  ]

  const botaoNovo = (
    <Button asChild>
      <Link to="/catalogo/kits/novo">
        <Plus aria-hidden />
        Novo kit
      </Link>
    </Button>
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kits"
        description="Composição de cada beca completa"
        actions={pode ? botaoNovo : undefined}
      />

      <DataList<Kit>
        controls={controls}
        columns={colunas}
        result={data}
        isLoading={isLoading}
        isError={isError}
        getRowId={(k) => k.id}
        searchPlaceholder="Buscar kit"
        emptyMessage="Nenhum kit cadastrado."
        errorMessage="Não foi possível carregar os kits."
        emptyAction={pode ? botaoNovo : undefined}
        filters={
          <FilterSelect
            placeholder="Situação"
            value={controls.filters.ativo ?? TODOS}
            onChange={(v) => controls.setFilter('ativo', v === TODOS ? undefined : v)}
            options={OPCOES_SITUACAO}
          />
        }
      />

      <ConfirmarDesativacao
        aberto={desativando !== null}
        titulo={`Desativar ${desativando?.nome ?? 'o kit'}?`}
        descricao="O kit deixa de aparecer nas escolhas, mas nada é apagado. Dá para ativar de novo depois."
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
