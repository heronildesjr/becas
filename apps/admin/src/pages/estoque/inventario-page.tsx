import { useState, type Dispatch, type SetStateAction } from 'react'
import { useParams } from 'react-router'
import { ROTULO_STATUS_CONTAGEM, type Contagem } from '@becas/shared'
import {
  Badge,
  Button,
  DetailHeader,
  DetailPage,
  DetailSection,
  DetailTabs,
  ErroDetalhe,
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
  descreverEscopo,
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
  leituras,
  setLeituras,
}: {
  contagem: Contagem
  leituras: LeituraDaSessao[]
  setLeituras: Dispatch<SetStateAction<LeituraDaSessao[]>>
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
          ativa={modo === 'leitura'}
          leituras={leituras}
          setLeituras={setLeituras}
        />
      </TabsContent>
      <TabsContent value="quantidade" forceMount className="data-[state=inactive]:hidden">
        <ContagemPorQuantidade contagem={contagem} />
      </TabsContent>
    </Tabs>
  )
}

function Conteudo({ contagem }: { contagem: Contagem }) {
  const { usuario } = useAuth()
  const [leituras, setLeituras] = useState<LeituraDaSessao[]>([])
  const [dialogo, setDialogo] = useState<AcaoContagem | null>(null)
  const acoes = usuario ? acoesDaContagem(contagem.status, usuario.papel) : []
  const motivos = acoes.filter((a) => a.motivo !== null)
  const abrirOuFechar = (acao: AcaoContagem) => (aberto: boolean) =>
    setDialogo(aberto ? acao : null)

  const abas = [
    ...(contagem.status === 'ABERTA'
      ? [
          {
            id: 'contar',
            rotulo: 'Contar',
            conteudo: <Contar contagem={contagem} leituras={leituras} setLeituras={setLeituras} />,
          },
        ]
      : []),
    ...(contagem.status === 'CANCELADA'
      ? [{ id: 'dados', rotulo: 'Dados', conteudo: <Dados contagem={contagem} /> }]
      : []),
    {
      id: 'divergencias',
      rotulo: 'Divergências',
      ...(contagem.resumo && contagem.status !== 'CANCELADA'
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
        meta={
          <>
            <StatusContagemBadge status={contagem.status} />
            {estaCega(contagem) && <Badge variant="outline">Cega</Badge>}
            <span className="break-words text-foreground">{descreverEscopo(contagem.escopo)}</span>
            <span>{descreverProgresso(contagem.progresso)}</span>
          </>
        }
        actions={
          acoes.length > 0 ? (
            <div className="flex flex-col items-start gap-1 sm:items-end">
              <div className="flex flex-wrap items-center gap-2">
                {acoes.map((a) => (
                  <Button
                    key={a.acao}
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
            </div>
          ) : undefined
        }
      />
      <DetailTabs abas={abas} rotulo="Seções da contagem" />
      <EncerrarContagemDialog
        contagem={contagem}
        aberto={dialogo === 'encerrar'}
        onOpenChange={abrirOuFechar('encerrar')}
      />
      <AprovarContagemDialog
        contagem={contagem}
        aberto={dialogo === 'aprovar'}
        onOpenChange={abrirOuFechar('aprovar')}
      />
      <ReabrirContagemDialog
        contagem={contagem}
        aberto={dialogo === 'reabrir'}
        onOpenChange={abrirOuFechar('reabrir')}
      />
      <CancelarContagemDialog
        contagem={contagem}
        aberto={dialogo === 'cancelar'}
        onOpenChange={abrirOuFechar('cancelar')}
      />
    </DetailPage>
  )
}

export function InventarioPage() {
  const { id } = useParams()
  const { data: contagem, isLoading, error } = useContagem(id)
  if (isLoading) return <Carregando />
  if (error || !contagem) {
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
  return <Conteudo contagem={contagem} />
}
