import { Boxes, Layers, Target } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ROTULO_SITUACAO_MINIMO, type AlertaMinimo } from '@becas/shared'
import {
  Badge,
  Button,
  DataList,
  FilterSelect,
  PageHeader,
  RowActions,
  useListQuery,
  type Column,
} from '@becas/ui'
import { TODOS, useOpcoesTipos } from '@/features/catalogo'
import { DefinirMinimoDialog, useAlertas, type VarianteComMinimo } from '@/features/estoque'

const FILTROS = ['tipoPecaId'] as const

/** Unidades da variante (lista de unidades filtrada por tipo, modelo, tamanho e cor). */
function linkDasUnidades(a: AlertaMinimo): string {
  const p = new URLSearchParams({
    tipoPecaId: a.variante.tipoPeca.id,
    modeloId: a.variante.modelo.id,
    tamanhoId: a.variante.tamanho.id,
    cor: a.variante.cor,
  })
  return `/almoxarifado/unidades?${p.toString()}`
}

/** Saldos do tipo, já com a busca pelo rótulo da variante. */
function linkDosSaldos(a: AlertaMinimo): string {
  const p = new URLSearchParams({ tipoPecaId: a.variante.tipoPeca.id, q: a.variante.modelo.nome })
  return `/almoxarifado/saldos?${p.toString()}`
}

export function AlertasPage() {
  const navegar = useNavigate()
  const controls = useListQuery({ filtros: FILTROS })
  const { data, isLoading, isError, isFetching } = useAlertas({
    ...controls.query,
    ...controls.filters,
  })
  const tipos = useOpcoesTipos()
  const [alvo, setAlvo] = useState<VarianteComMinimo | null>(null)
  const [aberto, setAberto] = useState(false)

  const colunas: Column<AlertaMinimo>[] = [
    {
      key: 'variante',
      header: 'Variante',
      render: (a) => (
        <span className="flex flex-col">
          <span className="font-medium break-words">{a.variante.rotulo}</span>
          <span className="text-xs text-muted-foreground">{a.variante.tipoPeca.nome}</span>
        </span>
      ),
    },
    {
      key: 'situacao',
      header: 'Situação',
      render: (a) => (
        <Badge variant={a.situacao === 'ZERADO' ? 'destructive' : 'warning'}>
          {ROTULO_SITUACAO_MINIMO[a.situacao]}
        </Badge>
      ),
    },
    { key: 'minimo', header: 'Mínimo', className: 'tabular-nums', render: (a) => a.minimo },
    {
      key: 'aptasAcervo',
      header: 'Aptas no acervo',
      className: 'tabular-nums',
      render: (a) => a.aptasAcervo,
    },
    {
      key: 'aptasAgora',
      header: 'Aptas agora',
      className: 'tabular-nums',
      render: (a) => a.aptasAgora,
    },
    {
      key: 'falta',
      header: 'Falta',
      className: 'tabular-nums font-medium',
      render: (a) => a.falta,
    },
    {
      key: 'actions',
      header: 'Ações',
      className: 'text-right',
      render: (a) => (
        <RowActions
          actions={[
            {
              tipo: 'visualizar',
              label: `Ver as unidades de ${a.variante.rotulo}`,
              icon: Boxes,
              onClick: () => void navegar(linkDasUnidades(a)),
            },
            {
              tipo: 'extra',
              label: `Ver os saldos de ${a.variante.modelo.nome}`,
              icon: Layers,
              onClick: () => void navegar(linkDosSaldos(a)),
            },
            {
              tipo: 'editar',
              label: `Definir o mínimo de ${a.variante.rotulo}`,
              icon: Target,
              onClick: () => {
                setAlvo({ variante: a.variante, minimo: a.minimo, aptasAcervo: a.aptasAcervo })
                setAberto(true)
              },
            },
          ]}
        />
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Alertas"
        description="Variantes com menos peças aptas no acervo do que o mínimo definido. Conta a condição mínima de locação do tipo; peças em manutenção não entram."
      />
      <DataList<AlertaMinimo>
        controls={controls}
        columns={colunas}
        result={data}
        isLoading={isLoading}
        isFetching={isFetching}
        isError={isError}
        getRowId={(a) => a.variante.id}
        searchPlaceholder="Buscar por modelo, cor ou tamanho"
        emptyMessage={
          controls.filtrado
            ? 'Nenhum alerta com estes filtros.'
            : 'Nenhuma variante abaixo do mínimo.'
        }
        emptyAction={
          controls.filtrado ? undefined : (
            <Button variant="outline" asChild>
              <Link to="/catalogo/variantes">Definir mínimos nas variantes</Link>
            </Button>
          )
        }
        errorMessage="Não foi possível carregar os alertas."
        filters={
          <FilterSelect
            placeholder="Tipo de peça"
            value={controls.filters.tipoPecaId ?? TODOS}
            onChange={(v) => controls.setFilter('tipoPecaId', v === TODOS ? undefined : v)}
            options={[
              { value: TODOS, label: 'Todos os tipos' },
              ...tipos.itens.map((t) => ({ value: t.id, label: t.nome })),
            ]}
          />
        }
      />
      <DefinirMinimoDialog aberto={aberto} alvo={alvo} onOpenChange={setAberto} />
    </div>
  )
}
