import { Printer } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import {
  ROTULO_MOTIVO_BAIXA,
  ROTULO_STATUS,
  formatarCentavos,
  type Movimento,
  type Unidade,
} from '@becas/shared'
import {
  Badge,
  Button,
  DetailHeader,
  DetailPage,
  DetailSection,
  DetailTabs,
  ErroCarga,
  ErroDetalhe,
  ResumoRow,
  Skeleton,
} from '@becas/ui'
import {
  AcoesDaUnidade,
  CondicaoBadge,
  FotoVisualizador,
  FotosDaUnidade,
  LinhaDoTempo,
  StatusBadge,
  descreverProximosLimiares,
  formatarDataCivil,
  fotosDoLivro,
  indiceDaFoto,
  useAcoesDeMovimento,
  useMovimentosDaUnidade,
  usePodeNoAlmoxarifado,
  useUnidade,
} from '@/features/almoxarifado'
import { useAuth } from '@/features/auth'
import { formatarData } from '@/lib/formato'
import { isNaoEncontrado } from '@/lib/http-error'

function Carregando() {
  return (
    <DetailPage>
      <div className="space-y-3" role="status" aria-label="Carregando a unidade">
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    </DetailPage>
  )
}

function AvisoDeBaixa({ baixa }: { baixa: Movimento | undefined }) {
  const motivo = baixa?.motivoBaixa
    ? ` por ${ROTULO_MOTIVO_BAIXA[baixa.motivoBaixa].toLowerCase()}`
    : ''
  const quando = baixa ? ` em ${formatarData(baixa.em)}` : ''
  return (
    <p role="status" className="rounded-lg border bg-muted p-3 text-sm">
      Baixada{quando}
      {motivo}. Baixa não se desfaz: a peça saiu do acervo e o código nunca volta a ser usado.
    </p>
  )
}

function Dados({ unidade, podeLerEntradas }: { unidade: Unidade; podeLerEntradas: boolean }) {
  const { variante } = unidade
  return (
    <DetailSection title="Dados da peça">
      <dl>
        <ResumoRow
          label="Variante"
          value={
            <Link
              to={`/catalogo/variantes?q=${encodeURIComponent(variante.modelo.nome)}`}
              className="underline underline-offset-4"
            >
              {variante.rotulo}
            </Link>
          }
        />
        <ResumoRow label="Tipo de peça" value={variante.tipoPeca.nome} />
        <ResumoRow label="Modelo" value={variante.modelo.nome} />
        <ResumoRow label="Tamanho" value={variante.tamanho.rotulo} />
        <ResumoRow label="Cor" value={variante.cor} />
        <ResumoRow
          label="Local atual"
          value={unidade.local?.caminho ?? ROTULO_STATUS[unidade.status]}
        />
        <ResumoRow label="Adquirida em" value={formatarDataCivil(unidade.adquiridaEm)} />
        {podeLerEntradas && unidade.lote && (
          <ResumoRow
            label="Lote de origem"
            value={
              <Link
                to={`/almoxarifado/entradas/${unidade.lote.id}`}
                className="underline underline-offset-4"
              >
                Lote {unidade.lote.numero}
              </Link>
            }
          />
        )}
        {podeLerEntradas && unidade.custo !== undefined && (
          <ResumoRow label="Custo" value={formatarCentavos(unidade.custo)} />
        )}
        <ResumoRow label="Usos" value={unidade.usos} />
        <ResumoRow label="Usos na última avaliação" value={unidade.usosNaUltimaAvaliacao} />
        <ResumoRow
          label="Próximos limiares"
          value={descreverProximosLimiares(unidade.usos, unidade.limiaresReavaliacao)}
        />
      </dl>
    </DetailSection>
  )
}

function Conteudo({ unidade }: { unidade: Unidade }) {
  const podeOperar = usePodeNoAlmoxarifado('operar')
  const podeLerEntradas = usePodeNoAlmoxarifado('lerEntradas')
  const { usuario } = useAuth()
  const { abrir, dialogos } = useAcoesDeMovimento()
  const livro = useMovimentosDaUnidade(unidade.id)
  const [fotoAberta, setFotoAberta] = useState<number | null>(null)
  const movimentos = livro.data?.pages.flatMap((p) => p.data) ?? []
  const fotos = fotosDoLivro(movimentos)
  const baixa = movimentos.find((m) => m.tipo === 'BAIXA')

  const abas = [
    {
      id: 'linha-do-tempo',
      rotulo: 'Linha do tempo',
      contagem: unidade.totalMovimentos,
      conteudo: livro.isLoading ? (
        <div className="space-y-3" role="status" aria-label="Carregando a linha do tempo">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : livro.isError ? (
        <ErroCarga
          mensagem="Não foi possível carregar a linha do tempo."
          onTentar={() => void livro.refetch()}
        />
      ) : (
        <div className="space-y-4">
          <LinhaDoTempo
            movimentos={movimentos}
            podeVerLote={podeLerEntradas}
            onAbrirFoto={(m, i) => {
              const foto = m.fotos[i]
              if (foto) setFotoAberta(indiceDaFoto(fotos, foto.id))
            }}
            onRecarregar={() => void livro.refetch()}
          />
          {livro.hasNextPage && (
            <Button
              type="button"
              variant="outline"
              disabled={livro.isFetchingNextPage}
              onClick={() => void livro.fetchNextPage()}
            >
              {livro.isFetchingNextPage ? 'Carregando…' : 'Carregar mais'}
            </Button>
          )}
        </div>
      ),
    },
    {
      id: 'dados',
      rotulo: 'Dados',
      conteudo: <Dados unidade={unidade} podeLerEntradas={podeLerEntradas} />,
    },
    {
      id: 'fotos',
      rotulo: 'Fotos',
      contagem: unidade.totalFotos,
      conteudo: <FotosDaUnidade unidadeId={unidade.id} />,
    },
  ]

  return (
    <DetailPage>
      <DetailHeader
        backTo="/almoxarifado/unidades"
        backLabel="Unidades"
        title={<span className="font-mono text-2xl">{unidade.codigo}</span>}
        meta={
          <>
            <span className="text-foreground">{unidade.variante.rotulo}</span>
            <CondicaoBadge condicao={unidade.condicao} />
            <StatusBadge status={unidade.status} />
            {unidade.reavaliacao.pendente && (
              <Badge variant="warning">
                Reavaliar
                {unidade.reavaliacao.limiar ? `: passou de ${unidade.reavaliacao.limiar} usos` : ''}
              </Badge>
            )}
            <span>{unidade.local?.caminho ?? 'Fora do almoxarifado'}</span>
          </>
        }
        actions={
          podeOperar ? (
            <>
              <AcoesDaUnidade unidade={unidade} papel={usuario?.papel} abrir={abrir} />
              <Button asChild variant="outline">
                <Link to={`/almoxarifado/etiquetas?codigos=${unidade.codigo}`}>
                  <Printer aria-hidden />
                  Imprimir etiqueta
                </Link>
              </Button>
            </>
          ) : undefined
        }
      />
      {unidade.status === 'BAIXADA' && <AvisoDeBaixa baixa={baixa} />}
      <DetailTabs abas={abas} rotulo="Seções da unidade" />
      {dialogos}
      <FotoVisualizador
        fotos={fotos}
        indice={fotoAberta}
        onIndice={setFotoAberta}
        onRecarregar={() => void livro.refetch()}
      />
    </DetailPage>
  )
}

export function UnidadePage() {
  const { id } = useParams()
  const { data: unidade, isLoading, error } = useUnidade(id)
  if (isLoading) return <Carregando />
  if (error || !unidade) {
    return (
      <DetailPage>
        <DetailHeader backTo="/almoxarifado/unidades" backLabel="Unidades" title="Unidade" />
        <ErroDetalhe
          naoEncontrado={isNaoEncontrado(error)}
          mensagemNaoEncontrado="Unidade não encontrada."
          mensagem="Não foi possível carregar a unidade."
        />
      </DetailPage>
    )
  }
  return <Conteudo unidade={unidade} />
}
