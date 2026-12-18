import { ClipboardCheck } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { rotuloCaminho, type UnidadeResumo } from '@becas/shared'
import { Button, DataList, PageHeader, useListQuery, type Column } from '@becas/ui'
import { useAuth } from '@/features/auth'
import {
  CondicaoBadge,
  StatusBadge,
  TEXTO_REAVALIAR_DEPOIS,
  descreverLimiar,
  descreverFila,
  podeReavaliar,
  useAcoesDeMovimento,
  useResumoAlmoxarifado,
  useUnidades,
  vizinhoNaFila,
} from '@/features/almoxarifado'

const SEM_FILTROS: readonly string[] = []

export function ReavaliacaoPage() {
  const { usuario } = useAuth()
  const controls = useListQuery({ filtros: SEM_FILTROS, sort: 'usos', order: 'desc' })
  const { data, isLoading, isError, isFetching } = useUnidades({
    ...controls.query,
    reavaliacao: true,
  })
  const fila = data?.data
  const resumo = useResumoAlmoxarifado()

  // A linha reavaliada sai da fila: o botão que abriu o diálogo deixa de existir, e o foco vai para a vizinha.
  const idsDaFila = useRef<readonly string[]>([])
  const retorno = useRef<{ id: string; vizinho: string | null } | null>(null)
  useEffect(() => {
    idsDaFila.current = fila?.map((u) => u.id) ?? []
  }, [fila])

  const { abrir, dialogos } = useAcoesDeMovimento({
    aoDevolverFoco: (evento) => {
      const alvo = retorno.current
      retorno.current = null
      if (alvo === null || idsDaFila.current.includes(alvo.id)) return
      evento.preventDefault()
      const botao =
        alvo.vizinho === null
          ? null
          : document.querySelector<HTMLElement>(`[data-reavaliar="${alvo.vizinho}"]`)
      ;(botao ?? document.getElementById('conteudo'))?.focus()
    },
  })

  function reavaliar(unidade: UnidadeResumo) {
    retorno.current = { id: unidade.id, vizinho: vizinhoNaFila(fila ?? [], unidade.id) }
    abrir('MUDANCA_CONDICAO', unidade)
  }

  const colunas: Column<UnidadeResumo>[] = [
    {
      key: 'codigo',
      header: 'Código',
      render: (u) => (
        <Link
          to={`/almoxarifado/unidades/${u.id}`}
          className="font-mono font-medium underline-offset-4 hover:underline"
        >
          {u.codigo}
        </Link>
      ),
    },
    {
      key: 'modelo',
      header: 'Peça',
      sortable: true,
      render: (u) => (
        <span className="flex flex-col">
          <span className="font-medium">{u.variante.modelo.nome}</span>
          <span className="text-xs text-muted-foreground">
            {u.variante.tamanho.rotulo} · {u.variante.cor}
          </span>
        </span>
      ),
    },
    {
      key: 'condicao',
      header: 'Condição',
      sortable: true,
      render: (u) => (
        <span className="flex flex-wrap items-center gap-1.5">
          <CondicaoBadge condicao={u.condicao} />
          {u.status !== 'DISPONIVEL' && <StatusBadge status={u.status} />}
        </span>
      ),
    },
    {
      key: 'usos',
      header: 'Usos',
      sortable: true,
      render: (u) => (
        <span className="flex flex-col">
          <span className="tabular-nums">{u.usos}</span>
          <span className="text-xs text-muted-foreground">
            {descreverLimiar(u.reavaliacao.limiar)}
          </span>
        </span>
      ),
    },
    {
      key: 'local',
      header: 'Local',
      render: (u) =>
        u.local ? (
          rotuloCaminho(u.local.caminho.split(' > '))
        ) : (
          <span className="text-muted-foreground">-</span>
        ),
    },
    {
      key: 'actions',
      header: 'Ações',
      className: 'text-right',
      render: (u) =>
        podeReavaliar(u, usuario?.papel) ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-reavaliar={u.id}
            aria-label={`Reavaliar ${u.codigo}`}
            onClick={() => reavaliar(u)}
          >
            <ClipboardCheck aria-hidden />
            Reavaliar
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">{TEXTO_REAVALIAR_DEPOIS}</span>
        ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reavaliação"
        description="Uma peça entra na fila ao passar do limite de usos do seu tipo. Reavalie o estado dela, ou mantenha a condição para tirá-la da fila."
      />
      <p role="status" className="text-sm font-medium">
        {data
          ? descreverFila(
              controls.filtrado
                ? (resumo.data?.reavaliacoesPendentes ?? data.meta.total)
                : data.meta.total,
              data.meta.total,
              controls.filtrado,
            )
          : 'Carregando a fila…'}
      </p>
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
            : 'Nenhuma peça esperando reavaliação.'
        }
        errorMessage="Não foi possível carregar a fila de reavaliação."
      />
      {dialogos}
    </div>
  )
}
