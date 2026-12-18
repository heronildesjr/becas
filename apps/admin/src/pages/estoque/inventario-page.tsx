import { TriangleAlert } from 'lucide-react'
import { useState, type Dispatch, type SetStateAction } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { ROTULO_STATUS_CONTAGEM, type Contagem } from '@becas/shared'
import {
  Badge,
  Button,
  DetailHeader,
  DetailPage,
  DetailSection,
  DetailTabs,
  ErroDetalhe,
  abaAtual,
  ResumoRow,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@becas/ui'
import { useAuth } from '@/features/auth'
import {
  AprovarContagemDialog,
  CancelarContagemDialog,
  ContagemPorLeitura,
  ContagemPorQuantidade,
  Divergencias,
  EncerrarContagemDialog,
  ReabrirContagemDialog,
  StatusContagemBadge,
  acoesDaContagem,
  avisoDaContagem,
  descreverEscopo,
  motivoParaNaoEncerrar,
  progressoCurto,
  descreverProgresso,
  estaCega,
  tituloDaContagem,
  useContagem,
  type AcaoContagem,
  type LeituraDaSessao,
} from '@/features/estoque'
import { formatarDataHora } from '@/lib/formato'
import { isNaoEncontrado } from '@/lib/http-error'

function Carregando() {
  return (
    <DetailPage>
      <div className="space-y-3" role="status" aria-label="Carregando a contagem">
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    </DetailPage>
  )
}

function Dados({ contagem }: { contagem: Contagem }) {
  return (
    <DetailSection title="Dados da contagem">
      <dl>
        <ResumoRow label="Escopo" value={descreverEscopo(contagem.escopo)} />
        <ResumoRow label="Status" value={ROTULO_STATUS_CONTAGEM[contagem.status]} />
        <ResumoRow label="Contagem cega" value={contagem.cega ? 'Sim' : 'Não'} />
        <ResumoRow label="Progresso" value={descreverProgresso(contagem.progresso)} />
        <ResumoRow
          label="Aberta"
          value={`${formatarDataHora(contagem.abertaEm)} por ${contagem.abertaPor.nome}`}
        />
        {contagem.encerradaEm && (
          <ResumoRow label="Encerrada em" value={formatarDataHora(contagem.encerradaEm)} />
        )}
        {contagem.aprovadaEm && (
          <ResumoRow
            label="Aprovada"
            value={`${formatarDataHora(contagem.aprovadaEm)}${contagem.aprovadaPor ? ` por ${contagem.aprovadaPor.nome}` : ''}`}
          />
        )}
        {contagem.canceladaEm && (
          <ResumoRow
            label="Cancelada"
            value={`${formatarDataHora(contagem.canceladaEm)}${contagem.canceladaPor ? ` por ${contagem.canceladaPor.nome}` : ''}`}
          />
        )}
        {contagem.motivoCancelamento && (
          <ResumoRow label="Motivo do cancelamento" value={contagem.motivoCancelamento} />
        )}
        <ResumoRow label="Observação" value={contagem.obs ?? '-'} />
      </dl>
    </DetailSection>
  )
}

function Contar({
  contagem,
  visivel,
  leituras,
  setLeituras,
  aoMudarFila,
  aoMudarRascunho,
}: {
  contagem: Contagem
  /** A aba Contar está na tela (ela fica montada nas outras abas). */
  visivel: boolean
  leituras: LeituraDaSessao[]
  setLeituras: Dispatch<SetStateAction<LeituraDaSessao[]>>
  aoMudarFila: (pendentes: number) => void
  aoMudarRascunho: (pendentes: number) => void
}) {
  const [modo, setModo] = useState('leitura')
  return (
    <Tabs value={modo} onValueChange={setModo}>
      <TabsList aria-label="Modo de contagem">
        <TabsTrigger value="leitura">Por leitura</TabsTrigger>
        <TabsTrigger value="quantidade">Por quantidade</TabsTrigger>
      </TabsList>
      {/* as duas ficam montadas: trocar não perde o que foi digitado (a câmera fecha ao sair) */}
      <TabsContent value="leitura" forceMount className="data-[state=inactive]:hidden">
        <ContagemPorLeitura
          contagem={contagem}
          ativa={visivel && modo === 'leitura'}
          leituras={leituras}
          setLeituras={setLeituras}
          aoMudarFila={aoMudarFila}
        />
      </TabsContent>
      <TabsContent value="quantidade" forceMount className="data-[state=inactive]:hidden">
        <ContagemPorQuantidade contagem={contagem} aoMudarRascunho={aoMudarRascunho} />
      </TabsContent>
    </Tabs>
  )
}

const ID_TITULO = 'contagem-titulo'

function Conteudo({ contagem }: { contagem: Contagem }) {
  const { usuario } = useAuth()
  const [parametros] = useSearchParams()
  const [leituras, setLeituras] = useState<LeituraDaSessao[]>([])
  const [leiturasNaFila, setLeiturasNaFila] = useState(0)
  const [gruposSemSalvar, setGruposSemSalvar] = useState(0)
  const [dialogo, setDialogo] = useState<AcaoContagem | null>(null)
  const [ultimaAcao, setUltimaAcao] = useState<AcaoContagem | null>(null)
  // encerrar espera as leituras a caminho e os números digitados (F3-REV-14)
  const naoEncerra =
    contagem.status === 'ABERTA' ? motivoParaNaoEncerrar(leiturasNaFila, gruposSemSalvar) : null
  const acoes = (usuario ? acoesDaContagem(contagem.status, usuario.papel) : []).map((a) =>
    a.acao === 'encerrar' && naoEncerra !== null
      ? { ...a, habilitada: false, motivo: naoEncerra }
      : a,
  )
  const aviso = usuario ? avisoDaContagem(contagem.status, usuario.papel) : null
  const motivos = acoes.filter((a) => a.motivo !== null)
  const abrirOuFechar = (acao: AcaoContagem) => (aberto: boolean) => {
    if (aberto) setUltimaAcao(acao)
    setDialogo(aberto ? acao : null)
  }
  /**
   * Depois de encerrar, aprovar, reabrir ou cancelar, os botões do cabeçalho mudam: se o que abriu
   * o diálogo sumiu, o foco vai ao título, e não ao body (F3-B-01).
   */
  const aoFecharFoco = (evento: Event) => {
    if (ultimaAcao !== null && document.getElementById(`acao-${ultimaAcao}`) !== null) return
    evento.preventDefault()
    document.getElementById(ID_TITULO)?.focus()
  }

  // a primeira aba (Contar, na aberta) é a padrão: sem parâmetro na URL, é ela
  const abaContarVisivel =
    contagem.status === 'ABERTA' &&
    abaAtual(parametros, [{ id: 'contar' }, { id: 'divergencias' }, { id: 'dados' }]) === 'contar'
  const abas = [
    ...(contagem.status === 'ABERTA'
      ? [
          {
            id: 'contar',
            rotulo: 'Contar',
            // fica montada nas outras abas: a fila de leituras e os números digitados não se
            // perdem na troca de aba (F3-REV-10, F3-REV-15)
            manterMontada: true,
            conteudo: (
              <Contar
                contagem={contagem}
                visivel={abaContarVisivel}
                leituras={leituras}
                setLeituras={setLeituras}
                aoMudarFila={setLeiturasNaFila}
                aoMudarRascunho={setGruposSemSalvar}
              />
            ),
          },
        ]
      : []),
    ...(contagem.status === 'CANCELADA'
      ? [{ id: 'dados', rotulo: 'Dados', conteudo: <Dados contagem={contagem} /> }]
      : []),
    {
      id: 'divergencias',
      rotulo: 'Divergências',
      // na aberta a aba não mostra divergências: sem contador (F3-INVENTARIO-06)
      ...(contagem.resumo && contagem.status !== 'CANCELADA' && contagem.status !== 'ABERTA'
        ? {
            contagem: Object.entries(contagem.resumo).reduce(
              (soma, [situacao, total]) => (situacao === 'OK' ? soma : soma + total),
              0,
            ),
          }
        : {}),
      conteudo: <Divergencias contagem={contagem} />,
    },
    ...(contagem.status === 'CANCELADA'
      ? []
      : [{ id: 'dados', rotulo: 'Dados', conteudo: <Dados contagem={contagem} /> }]),
  ]

  return (
    <DetailPage>
      <DetailHeader
        backTo="/estoque/inventarios"
        backLabel="Inventários"
        title={tituloDaContagem(contagem.numero)}
        tituloId={ID_TITULO}
        meta={
          <>
            <StatusContagemBadge status={contagem.status} />
            {estaCega(contagem) && <Badge variant="outline">Cega</Badge>}
            <span className="break-words text-foreground">{descreverEscopo(contagem.escopo)}</span>
            <span>{progressoCurto(contagem.progresso)}</span>
          </>
        }
        actions={
          acoes.length > 0 ? (
            <div className="flex flex-col items-start gap-1 sm:items-end">
              <div className="flex flex-wrap items-center gap-2">
                {acoes.map((a) => (
                  <Button
                    key={a.acao}
                    id={`acao-${a.acao}`}
                    type="button"
                    variant={a.destaque ? 'default' : 'outline'}
                    disabled={!a.habilitada}
                    aria-describedby={a.motivo ? `motivo-${a.acao}` : undefined}
                    onClick={() => setDialogo(a.acao)}
                  >
                    {a.rotulo}
                  </Button>
                ))}
              </div>
              {motivos.map((a) => (
                <p key={a.acao} id={`motivo-${a.acao}`} className="text-xs text-muted-foreground">
                  {a.motivo}
                </p>
              ))}
              {aviso && <p className="text-xs text-muted-foreground">{aviso}</p>}
            </div>
          ) : undefined
        }
      />
      <DetailTabs abas={abas} rotulo="Seções da contagem" />
      <EncerrarContagemDialog
        contagem={contagem}
        aberto={dialogo === 'encerrar'}
        onOpenChange={abrirOuFechar('encerrar')}
        aoFecharFoco={aoFecharFoco}
      />
      <AprovarContagemDialog
        contagem={contagem}
        aberto={dialogo === 'aprovar'}
        onOpenChange={abrirOuFechar('aprovar')}
        aoFecharFoco={aoFecharFoco}
      />
      <ReabrirContagemDialog
        contagem={contagem}
        aberto={dialogo === 'reabrir'}
        onOpenChange={abrirOuFechar('reabrir')}
        aoFecharFoco={aoFecharFoco}
      />
      <CancelarContagemDialog
        contagem={contagem}
        aberto={dialogo === 'cancelar'}
        onOpenChange={abrirOuFechar('cancelar')}
        aoFecharFoco={aoFecharFoco}
      />
    </DetailPage>
  )
}

export function InventarioPage() {
  const { id } = useParams()
  const { data: contagem, isLoading, error, refetch, isFetching } = useContagem(id)
  if (isLoading) return <Carregando />
  // só é erro de tela quando não há o que mostrar: falha na recarga vira aviso (F3-REV-16)
  if (!contagem) {
    return (
      <DetailPage>
        <DetailHeader backTo="/estoque/inventarios" backLabel="Inventários" title="Contagem" />
        <ErroDetalhe
          naoEncontrado={isNaoEncontrado(error)}
          mensagemNaoEncontrado="Contagem não encontrada."
          mensagem="Não foi possível carregar a contagem."
        />
      </DetailPage>
    )
  }
  return (
    <>
      {error && (
        <div
          role="alert"
          className="mx-auto mb-4 flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3 text-sm"
        >
          <span className="flex items-start gap-2">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            Não foi possível atualizar a contagem: o que está na tela pode estar antigo.
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isFetching}
            onClick={() => void refetch()}
          >
            Tentar de novo
          </Button>
        </div>
      )}
      {/* outra contagem pela mesma rota não herda leituras, rascunho nem diálogo aberto */}
      <Conteudo key={contagem.id} contagem={contagem} />
    </>
  )
}
