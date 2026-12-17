import { Pencil, Plus, ToggleLeft, ToggleRight } from 'lucide-react'
import { useState } from 'react'
import type { Grade } from '@becas/shared'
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
  GradeFormDialog,
  OPCOES_SITUACAO,
  SituacaoBadge,
  TODOS,
  alterarSituacao,
  resumirTamanhos,
  useAtualizarGrade,
  useGrades,
  usePodeEscrever,
} from '@/features/catalogo'

const FILTROS = ['ativo'] as const

export function GradesPage() {
  const controls = useListQuery({ filtros: FILTROS, sort: 'nome' })
  const { data, isLoading, isError } = useGrades({ ...controls.query, ...controls.filters })
  const atualizar = useAtualizarGrade()
  const pode = usePodeEscrever('grades')

  const [formAberto, setFormAberto] = useState(false)
  const [formAlvo, setFormAlvo] = useState<'criar' | Grade>('criar')
  const [desativando, setDesativando] = useState<Grade | null>(null)

  function abrirForm(alvo: 'criar' | Grade) {
    setFormAlvo(alvo)
    setFormAberto(true)
  }

  function mudarSituacao(grade: Grade, ativo: boolean) {
    void alterarSituacao({
      executar: (valor) => atualizar.mutateAsync({ id: grade.id, dados: { ativo: valor } }),
      ativo,
      rotulo: 'Grade',
      feminino: true,
    })
  }

  const colunas: Column<Grade>[] = [
    {
      key: 'nome',
      header: 'Nome',
      sortable: true,
      render: (g) => <span className="font-medium">{g.nome}</span>,
    },
    {
      key: 'tamanhos',
      header: 'Tamanhos',
      render: (g) => resumirTamanhos(g.tamanhos.map((t) => t.rotulo)),
    },
    { key: 'tipos', header: 'Tipos de peça', render: (g) => g.totalTipos },
    { key: 'situacao', header: 'Situação', render: (g) => <SituacaoBadge ativo={g.ativo} /> },
  ]
  if (pode) {
    colunas.push({
      key: 'actions',
      header: 'Ações',
      className: 'text-right',
      render: (g) => (
        <RowActions
          actions={[
            {
              tipo: 'editar',
              label: `Editar ${g.nome}`,
              icon: Pencil,
              onClick: () => abrirForm(g),
            },
            g.ativo
              ? {
                  tipo: 'alternar',
                  label: `Desativar ${g.nome}`,
                  icon: ToggleRight,
                  destructive: true,
                  onClick: () => setDesativando(g),
                }
              : {
                  tipo: 'alternar',
                  label: `Ativar ${g.nome}`,
                  icon: ToggleLeft,
                  onClick: () => mudarSituacao(g, true),
                },
          ]}
        />
      ),
    })
  }

  const botaoNova = (
    <Button onClick={() => abrirForm('criar')}>
      <Plus aria-hidden />
      Nova grade
    </Button>
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Grades"
        description="Escalas de tamanho usadas pelos tipos de peça"
        actions={pode ? botaoNova : undefined}
      />

      <DataList<Grade>
        controls={controls}
        columns={colunas}
        result={data}
        isLoading={isLoading}
        isError={isError}
        getRowId={(g) => g.id}
        searchPlaceholder="Buscar grade"
        emptyMessage="Nenhuma grade cadastrada."
        errorMessage="Não foi possível carregar as grades."
        emptyAction={pode ? botaoNova : undefined}
        filters={
          <FilterSelect
            placeholder="Situação"
            value={controls.filters.ativo ?? TODOS}
            onChange={(v) => controls.setFilter('ativo', v === TODOS ? undefined : v)}
            options={OPCOES_SITUACAO}
          />
        }
      />

      {pode && <GradeFormDialog aberto={formAberto} alvo={formAlvo} onOpenChange={setFormAberto} />}

      <ConfirmarDesativacao
        aberto={desativando !== null}
        titulo={`Desativar ${desativando?.nome ?? 'a grade'}?`}
        descricao="A grade deixa de aparecer ao criar tipos de peça. Os tipos e variantes que já a usam continuam como estão. Dá para ativar de novo depois."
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
