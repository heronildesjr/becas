import { Eye, Pencil } from 'lucide-react'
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
import { TODOS, useOpcoesTipos, useTodosTipos } from '@/features/catalogo'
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

/** Saldo da própria variante. */
function linkDoSaldo(a: AlertaMinimo): string {
  return `/almoxarifado/saldos/${a.variante.id}`
}

const ID_TITULO = 'alertas-titulo'

export function AlertasPage() {
  const navegar = useNavigate()
  const controls = useListQuery({ filtros: FILTROS })
  const { data, isLoading, isError, isFetching } = useAlertas({
    ...controls.query,
    ...controls.filters,
  })
  const tipos = useOpcoesTipos()
  const todosTipos = useTodosTipos()
  const rastreioDoTipo = new Map(todosTipos.map((t) => [t.id, t.rastreio]))
  const [alvo, setAlvo] = useState<VarianteComMinimo | null>(null)
  const [aberto, setAberto] = useState(false)

  const definirMinimo = (a: AlertaMinimo) => {
    setAlvo({ variante: a.variante, minimo: a.minimo, aptasAcervo: a.aptasAcervo })
    setAberto(true)
  }

  /**
   * A linha some da lista quando o mínimo novo deixa a variante atendida: o foco volta ao título
   * em vez de cair no body (F3-B-04).
   */
  const aoFecharFoco = (evento: Event) => {
    if (alvo !== null && document.getElementById(`minimo-${alvo.variante.id}`) !== null) return
    evento.preventDefault()
    document.getElementById(ID_TITULO)?.focus()
  }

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
    {
      key: 'minimo',
      header: 'Mínimo',
      className: 'tabular-nums',
      // o número leva ao diálogo: a ação principal da tela com texto, não só no ícone (F3-ALERTAS-02)
      render: (a) => (
        <Button
          id={`minimo-${a.variante.id}`}
          type="button"
          variant="link"
          className="h-auto min-h-6 min-w-6 p-0 tabular-nums pointer-coarse:min-h-10 pointer-coarse:min-w-10"
          aria-label={`Mínimo ${a.minimo}. Definir o mínimo de ${a.variante.rotulo}`}
          onClick={() => definirMinimo(a)}
        >
          {a.minimo}
        </Button>
      ),
    },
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
      // "Falta" já é a peça que a contagem não achou: aqui é o que falta para o mínimo
      header: 'Para o mínimo',
      className: 'tabular-nums font-medium',
      render: (a) => a.falta,
    },
    {
      key: 'actions',
      header: 'Ações',
      className: 'text-right',
      render: (a) => {
        // uma ação de ver só, conforme o rastreio do tipo (F3-ALERTAS-01): unidades para peça com
        // etiqueta, o saldo da variante para peça por quantidade
        const rastreio = rastreioDoTipo.get(a.variante.tipoPeca.id)
        return (
          <RowActions
            actions={[
              ...(rastreio === 'UNITARIO'
                ? [
                    {
                      tipo: 'visualizar' as const,
                      label: `Ver as unidades de ${a.variante.rotulo}`,
                      icon: Eye,
                      onClick: () => void navegar(linkDasUnidades(a)),
                    },
                  ]
                : rastreio === 'QUANTIDADE'
                  ? [
                      {
                        tipo: 'visualizar' as const,
                        label: `Ver o saldo de ${a.variante.rotulo}`,
                        icon: Eye,
                        onClick: () => void navegar(linkDoSaldo(a)),
                      },
                    ]
                  : []),
              {
                tipo: 'editar',
                label: `Definir o mínimo de ${a.variante.rotulo}`,
                icon: Pencil,
                onClick: () => definirMinimo(a),
              },
            ]}
          />
        )
      },
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        tituloId={ID_TITULO}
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
      <DefinirMinimoDialog
        aberto={aberto}
        alvo={alvo}
        onOpenChange={setAberto}
        aoFecharFoco={aoFecharFoco}
      />
    </div>
  )
}
