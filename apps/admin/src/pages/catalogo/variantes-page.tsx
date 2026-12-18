import { Pencil, Plus, ToggleLeft, ToggleRight } from 'lucide-react'
import { useState } from 'react'
import { rotuloVariante, type Variante } from '@becas/shared'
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
  OPCOES_SITUACAO,
  SituacaoBadge,
  TODOS,
  VarianteFormDialog,
  VariantesLoteDialog,
  alterarSituacao,
  useAtualizarVariante,
  usePodeEscrever,
  useTodosModelos,
  useTodosTipos,
  useVariantes,
} from '@/features/catalogo'

const FILTROS = ['tipoPecaId', 'modeloId', 'ativo'] as const

function paisInativos(v: Variante): string[] {
  const pais: string[] = []
  if (!v.modelo.ativo) pais.push('modelo')
  if (!v.tipoPeca.ativo) pais.push('tipo de peça')
  return pais
}

export function VariantesPage() {
  const controls = useListQuery({ filtros: FILTROS, sort: 'modelo' })
  const { data, isLoading, isError } = useVariantes({ ...controls.query, ...controls.filters })
  const atualizar = useAtualizarVariante()
  const tipos = useTodosTipos()
  const modelos = useTodosModelos()
  const pode = usePodeEscrever('variantes')

  const [loteAberto, setLoteAberto] = useState(false)
  const [editando, setEditando] = useState<Variante | null>(null)
  const [formAberto, setFormAberto] = useState(false)
  const [desativando, setDesativando] = useState<Variante | null>(null)

  function editar(variante: Variante) {
    setEditando(variante)
    setFormAberto(true)
  }

  function mudarSituacao(variante: Variante, ativo: boolean) {
    void alterarSituacao({
      executar: (valor) => atualizar.mutateAsync({ id: variante.id, dados: { ativo: valor } }),
      ativo,
      rotulo: 'Variante',
      feminino: true,
    })
  }

  const tipoFiltrado = controls.filters.tipoPecaId
  const modeloFiltrado = controls.filters.modeloId
  const opcoesTipo: FilterOption[] = [
    { value: TODOS, label: 'Todos os tipos de peça' },
    ...tipos.map((t) => ({ value: t.id, label: t.nome })),
  ]
  const opcoesModelo: FilterOption[] = [
    { value: TODOS, label: 'Todos os modelos' },
    ...modelos
      .filter((m) => !tipoFiltrado || m.tipoPeca.id === tipoFiltrado || m.id === modeloFiltrado)
      .map((m) => ({ value: m.id, label: m.nome })),
  ]

  const colunas: Column<Variante>[] = [
    {
      key: 'modelo',
      header: 'Modelo',
      sortable: true,
      render: (v) => <span className="font-medium">{v.modelo.nome}</span>,
    },
    { key: 'tipo', header: 'Tipo de peça', render: (v) => v.tipoPeca.nome },
    { key: 'tamanho', header: 'Tamanho', sortable: true, render: (v) => v.tamanho.rotulo },
    { key: 'cor', header: 'Cor', sortable: true, render: (v) => v.cor },
    {
      key: 'minimo',
      header: 'Mínimo',
      className: 'tabular-nums',
      render: (v) =>
        v.estoqueMinimo === null ? (
          <span className="text-muted-foreground">
            -<span className="sr-only">sem estoque mínimo</span>
          </span>
        ) : (
          v.estoqueMinimo
        ),
    },
    {
      key: 'situacao',
      header: 'Situação',
      render: (v) => <SituacaoBadge ativo={v.ativo} inativoPor={paisInativos(v)} />,
    },
  ]
  if (pode) {
    colunas.push({
      key: 'actions',
      header: 'Ações',
      className: 'text-right',
      render: (v) => {
        const nome = rotuloVariante({
          modelo: v.modelo.nome,
          tamanho: v.tamanho.rotulo,
          cor: v.cor,
        })
        return (
          <RowActions
            actions={[
              {
                tipo: 'editar',
                label: `Editar a cor de ${nome}`,
                icon: Pencil,
                onClick: () => editar(v),
              },
              v.ativo
                ? {
                    tipo: 'alternar',
                    label: `Desativar ${nome}`,
                    icon: ToggleRight,
                    destructive: true,
                    onClick: () => setDesativando(v),
                  }
                : {
                    tipo: 'alternar',
                    label: `Ativar ${nome}`,
                    icon: ToggleLeft,
                    onClick: () => mudarSituacao(v, true),
                  },
            ]}
          />
        )
      },
    })
  }

  const botaoNovas = (
    <Button onClick={() => setLoteAberto(true)}>
      <Plus aria-hidden />
      Novas variantes
    </Button>
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Variantes"
        description="Modelo, tamanho e cor: o item que o estoque controla"
        actions={pode ? botaoNovas : undefined}
      />

      <DataList<Variante>
        controls={controls}
        columns={colunas}
        result={data}
        isLoading={isLoading}
        isError={isError}
        getRowId={(v) => v.id}
        searchPlaceholder="Buscar por modelo, tamanho ou cor"
        emptyMessage="Nenhuma variante cadastrada."
        errorMessage="Não foi possível carregar as variantes."
        emptyAction={pode ? botaoNovas : undefined}
        filters={
          <>
            <FilterSelect
              placeholder="Tipo de peça"
              value={tipoFiltrado ?? TODOS}
              onChange={(v) => controls.setFilter('tipoPecaId', v === TODOS ? undefined : v)}
              options={opcoesTipo}
            />
            <FilterSelect
              placeholder="Modelo"
              value={modeloFiltrado ?? TODOS}
              onChange={(v) => controls.setFilter('modeloId', v === TODOS ? undefined : v)}
              options={opcoesModelo}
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
        <>
          <VariantesLoteDialog
            aberto={loteAberto}
            modeloIdInicial={modeloFiltrado}
            onOpenChange={setLoteAberto}
          />
          <VarianteFormDialog
            aberto={formAberto}
            variante={editando}
            onOpenChange={setFormAberto}
          />
        </>
      )}

      <ConfirmarDesativacao
        aberto={desativando !== null}
        titulo="Desativar esta variante?"
        descricao={
          desativando
            ? `${rotuloVariante({ modelo: desativando.modelo.nome, tamanho: desativando.tamanho.rotulo, cor: desativando.cor })} deixa de aparecer nas escolhas, mas nada é apagado. Dá para ativar de novo depois.`
            : ''
        }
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
