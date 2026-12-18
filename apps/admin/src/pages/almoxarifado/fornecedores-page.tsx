import { Pencil, Plus, ToggleLeft, ToggleRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import type { Fornecedor } from '@becas/shared'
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
} from '@/features/catalogo'
import {
  FornecedorFormDialog,
  useAtualizarFornecedor,
  useFornecedores,
  usePodeNoAlmoxarifado,
} from '@/features/almoxarifado'

const FILTROS = ['ativo'] as const

export function FornecedoresPage() {
  const controls = useListQuery({ filtros: FILTROS, sort: 'nome' })
  const { data, isLoading, isError, isFetching } = useFornecedores({
    ...controls.query,
    ...controls.filters,
  })
  const atualizar = useAtualizarFornecedor()
  const pode = usePodeNoAlmoxarifado('operar')
  const [formAberto, setFormAberto] = useState(false)
  const [formAlvo, setFormAlvo] = useState<'criar' | Fornecedor>('criar')
  const [desativando, setDesativando] = useState<Fornecedor | null>(null)

  function abrirForm(alvo: 'criar' | Fornecedor) {
    setFormAlvo(alvo)
    setFormAberto(true)
  }

  function mudarSituacao(fornecedor: Fornecedor, ativo: boolean) {
    void alterarSituacao({
      executar: (valor) => atualizar.mutateAsync({ id: fornecedor.id, dados: { ativo: valor } }),
      ativo,
      rotulo: 'Fornecedor',
      feminino: false,
    })
  }

  const colunas: Column<Fornecedor>[] = [
    {
      key: 'nome',
      header: 'Nome',
      sortable: true,
      render: (f) => <span className="font-medium">{f.nome}</span>,
    },
    { key: 'contato', header: 'Contato', render: (f) => f.contato ?? '-' },
    {
      key: 'lotes',
      header: 'Lotes',
      render: (f) =>
        f.totalLotes > 0 ? (
          <Link
            to={`/almoxarifado/entradas?fornecedorId=${f.id}`}
            aria-label={`${f.totalLotes} ${f.totalLotes === 1 ? 'lote' : 'lotes'} de ${f.nome}`}
            className="inline-flex min-h-6 min-w-6 items-center justify-center underline decoration-muted-foreground/50 underline-offset-4 hover:decoration-current focus-visible:decoration-current pointer-coarse:min-h-10 pointer-coarse:min-w-10"
          >
            {f.totalLotes}
          </Link>
        ) : (
          f.totalLotes
        ),
    },
    { key: 'situacao', header: 'Situação', render: (f) => <SituacaoBadge ativo={f.ativo} /> },
  ]
  if (pode) {
    colunas.push({
      key: 'actions',
      header: 'Ações',
      className: 'text-right',
      render: (f) => (
        <RowActions
          actions={[
            {
              tipo: 'editar',
              label: `Editar ${f.nome}`,
              icon: Pencil,
              onClick: () => abrirForm(f),
            },
            f.ativo
              ? {
                  tipo: 'alternar',
                  label: `Desativar ${f.nome}`,
                  icon: ToggleRight,
                  destructive: true,
                  onClick: () => setDesativando(f),
                }
              : {
                  tipo: 'alternar',
                  label: `Ativar ${f.nome}`,
                  icon: ToggleLeft,
                  onClick: () => mudarSituacao(f, true),
                },
          ]}
        />
      ),
    })
  }

  const botaoNovo = (
    <Button onClick={() => abrirForm('criar')}>
      <Plus aria-hidden />
      Novo fornecedor
    </Button>
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fornecedores"
        description="Quem vende as peças nas entradas por compra"
        actions={pode ? botaoNovo : undefined}
      />

      <DataList<Fornecedor>
        controls={controls}
        columns={colunas}
        result={data}
        isLoading={isLoading}
        isFetching={isFetching}
        isError={isError}
        getRowId={(f) => f.id}
        searchPlaceholder="Buscar fornecedor"
        emptyMessage="Nenhum fornecedor cadastrado."
        errorMessage="Não foi possível carregar os fornecedores."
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

      {pode && (
        <FornecedorFormDialog aberto={formAberto} alvo={formAlvo} onOpenChange={setFormAberto} />
      )}

      <ConfirmarDesativacao
        aberto={desativando !== null}
        titulo={`Desativar ${desativando?.nome ?? 'o fornecedor'}?`}
        descricao="O fornecedor deixa de aparecer ao dar entrada por compra. Os lotes que já existem continuam como estão. Dá para ativar de novo depois."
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
