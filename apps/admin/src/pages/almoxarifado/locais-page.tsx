import { FolderPlus, Search, Warehouse } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import {
  ROTULO_TIPO_LOCAL,
  PROFUNDIDADE_MAXIMA_LOCAL,
  rotuloCaminho,
  type Local,
} from '@becas/shared'
import {
  Badge,
  Button,
  DetailSection,
  EmptyState,
  ErroCarga,
  Input,
  PageHeader,
  ResumoRow,
  Skeleton,
} from '@becas/ui'
import { ConfirmarDesativacao, alterarSituacao } from '@/features/catalogo'
import {
  ArvoreDeLocais,
  descreverRamo,
  filtrarArvore,
  linhasVisiveis,
  montarArvore,
  seloInativo,
  LocalFormDialog,
  useAtualizarLocal,
  useLocais,
  usePodeNoAlmoxarifado,
  type AlvoLocal,
} from '@/features/almoxarifado'

const ALVO_INICIAL: AlvoLocal = { modo: 'novo', local: null, paiId: null }

function PainelDoLocal({
  local,
  ramo,
  pode,
  onAdicionar,
  onEditar,
  onMover,
  onDesativar,
  onReativar,
}: {
  local: Local
  ramo: { unidades: number; pecas: number }
  pode: boolean
  onAdicionar: () => void
  onEditar: () => void
  onMover: () => void
  onDesativar: () => void
  onReativar: () => void
}) {
  const selo = seloInativo(local)
  const cheio = local.nivel >= PROFUNDIDADE_MAXIMA_LOCAL
  return (
    <DetailSection title={local.nome} description={rotuloCaminho(local.caminho)}>
      <dl className="mb-4">
        <ResumoRow label="Tipo" value={ROTULO_TIPO_LOCAL[local.tipo]} />
        <ResumoRow label="Aqui dentro" value={descreverRamo(ramo.unidades, ramo.pecas)} />
        <ResumoRow
          label="Situação"
          value={<Badge variant={selo === null ? 'success' : 'neutral'}>{selo ?? 'Ativo'}</Badge>}
        />
      </dl>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm">
          <Link to={`/almoxarifado/unidades?localId=${local.id}`}>Ver o que está aqui</Link>
        </Button>
        {pode && (
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={onAdicionar}
              disabled={cheio || !local.ativoEfetivo}
              title={cheio ? 'Este local já está no quinto nível.' : undefined}
            >
              Novo local dentro de {local.nome}
            </Button>
            <Button variant="outline" size="sm" onClick={onEditar}>
              Renomear
            </Button>
            <Button variant="outline" size="sm" onClick={onMover}>
              Mover
            </Button>
            {local.ativo ? (
              <Button variant="outline" size="sm" onClick={onDesativar}>
                Desativar
              </Button>
            ) : (
              <Button variant="outline" size="sm" onClick={onReativar}>
                Reativar
              </Button>
            )}
          </>
        )}
      </div>
    </DetailSection>
  )
}

export function LocaisPage() {
  const { data: locais, isLoading, isError } = useLocais()
  const atualizar = useAtualizarLocal()
  const pode = usePodeNoAlmoxarifado('operar')
  const [busca, setBusca] = useState('')
  const [recolhidos, setRecolhidos] = useState<ReadonlySet<string>>(() => new Set())
  const [selecionadoId, setSelecionadoId] = useState<string | null>(null)
  const [formAberto, setFormAberto] = useState(false)
  const [alvo, setAlvo] = useState<AlvoLocal>(ALVO_INICIAL)
  const [desativando, setDesativando] = useState<Local | null>(null)
  const painel = useRef<HTMLDivElement>(null)

  const raizes = useMemo(() => montarArvore(locais ?? []), [locais])
  const filtrando = busca.trim() !== ''
  const visiveis = useMemo(() => filtrarArvore(raizes, busca), [raizes, busca])
  const linhas = useMemo(
    () => linhasVisiveis(visiveis, recolhidos, filtrando),
    [visiveis, recolhidos, filtrando],
  )
  const selecionado = locais?.find((l) => l.id === selecionadoId) ?? null
  const ramoDoSelecionado = useMemo(() => {
    const achar = (nos: typeof raizes): (typeof raizes)[number] | undefined => {
      for (const no of nos) {
        if (no.local.id === selecionadoId) return no
        const dentro = achar(no.filhos)
        if (dentro) return dentro
      }
      return undefined
    }
    const no = achar(raizes)
    return { unidades: no?.unidadesRamo ?? 0, pecas: no?.pecasRamo ?? 0 }
  }, [raizes, selecionadoId])

  function abrir(novo: AlvoLocal) {
    setAlvo(novo)
    setFormAberto(true)
  }

  function alternar(id: string, abrirNo: boolean) {
    setRecolhidos((atual) => {
      const proximo = new Set(atual)
      if (abrirNo) proximo.delete(id)
      else proximo.add(id)
      return proximo
    })
  }

  /** Abaixo de lg o painel fica depois da árvore: o toque no nó leva a tela até ele. */
  function levarAoPainel() {
    if (window.matchMedia('(min-width: 1024px)').matches) return
    requestAnimationFrame(() =>
      painel.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }),
    )
  }

  function mudarSituacao(local: Local, ativo: boolean) {
    void alterarSituacao({
      executar: (valor) => atualizar.mutateAsync({ id: local.id, dados: { ativo: valor } }),
      ativo,
      rotulo: 'Local',
      feminino: false,
    })
  }

  const botaoNovo = (
    <Button onClick={() => abrir({ modo: 'novo', local: null, paiId: null })}>
      <FolderPlus aria-hidden />
      Novo local
    </Button>
  )

  let corpo
  if (isLoading) {
    corpo = (
      <div className="space-y-2" role="status" aria-label="Carregando os locais">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-3/4" />
      </div>
    )
  } else if (isError || !locais) {
    corpo = <ErroCarga mensagem="Não foi possível carregar os locais." />
  } else if (locais.length === 0) {
    corpo = (
      <EmptyState
        icon={Warehouse}
        title="Nenhum local ainda"
        description="Cadastre onde as peças ficam: uma sala, depois as araras e caixas dentro dela."
        action={pode ? botaoNovo : undefined}
      />
    )
  } else {
    corpo = (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-3 rounded-lg border bg-card p-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar local"
              aria-label="Buscar local"
              className="pl-9"
            />
          </div>
          {linhas.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground" role="status">
              Nenhum local encontrado para esta busca.
            </p>
          ) : (
            <ArvoreDeLocais
              linhas={linhas}
              selecionadoId={selecionadoId}
              onSelecionar={setSelecionadoId}
              aoTocar={levarAoPainel}
              onAlternar={alternar}
            />
          )}
        </div>
        <div ref={painel} className="scroll-mb-4">
          {selecionado ? (
            <PainelDoLocal
              local={selecionado}
              ramo={ramoDoSelecionado}
              pode={pode}
              onAdicionar={() => abrir({ modo: 'novo', local: null, paiId: selecionado.id })}
              onEditar={() => abrir({ modo: 'editar', local: selecionado, paiId: null })}
              onMover={() => abrir({ modo: 'mover', local: selecionado, paiId: null })}
              onDesativar={() => setDesativando(selecionado)}
              onReativar={() => mudarSituacao(selecionado, true)}
            />
          ) : (
            <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
              Escolha um local na árvore para ver o que há nele
              {pode ? ' e para renomear, mover ou desativar.' : '.'}
            </p>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Locais"
        description="Onde as peças ficam guardadas: salas, araras, estantes e caixas"
        actions={pode ? botaoNovo : undefined}
      />
      {corpo}
      {pode && <LocalFormDialog aberto={formAberto} alvo={alvo} onOpenChange={setFormAberto} />}
      <ConfirmarDesativacao
        aberto={desativando !== null}
        titulo={`Desativar ${desativando?.nome ?? 'o local'}?`}
        descricao="O local e o que está dentro dele deixam de aparecer ao guardar peças. Só dá para desativar se não houver peça guardada ali. Dá para reativar depois."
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
