import { useState } from 'react'
import { useParams } from 'react-router'
import {
  Button,
  DetailHeader,
  DetailPage,
  DetailSection,
  DetailTabs,
  ErroCarga,
  ErroDetalhe,
  Skeleton,
} from '@becas/ui'
import {
  BaldesDaVariante,
  FotoVisualizador,
  LinhaDoTempo,
  baldesDoDetalhe,
  fotosDoLivro,
  indiceDaFoto,
  pluralizar,
  useAcoesDeMovimento,
  useMovimentosDoSaldo,
  usePodeNoAlmoxarifado,
  useSaldo,
} from '@/features/almoxarifado'
import { useAuth } from '@/features/auth'
import { isNaoEncontrado } from '@/lib/http-error'
import type { SaldoDetalhe } from '@becas/shared'

function Carregando() {
  return (
    <DetailPage>
      <div className="space-y-3" role="status" aria-label="Carregando o saldo">
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-56 w-full" />
      </div>
    </DetailPage>
  )
}

function Conteudo({ detalhe }: { detalhe: SaldoDetalhe }) {
  const { usuario } = useAuth()
  const podeLerEntradas = usePodeNoAlmoxarifado('lerEntradas')
  const { abrirAlvo, dialogos } = useAcoesDeMovimento()
  const livro = useMovimentosDoSaldo(detalhe.variante.id)
  const [fotoAberta, setFotoAberta] = useState<number | null>(null)
  const movimentos = livro.data?.pages.flatMap((p) => p.data) ?? []
  const fotos = fotosDoLivro(movimentos)
  const { dentro, fora } = baldesDoDetalhe(detalhe)
  const totalDentro = dentro.reduce((soma, b) => soma + b.qtd, 0)
  const totalFora = fora.reduce((soma, b) => soma + b.qtd, 0)

  const abas = [
    {
      id: 'onde',
      rotulo: 'Onde está',
      conteudo: (
        <DetailSection
          title="Onde estão as peças"
          description="Cada linha é um grupo de peças com a mesma condição e o mesmo lugar."
        >
          <BaldesDaVariante
            dentro={dentro}
            fora={fora}
            papel={usuario?.papel}
            abrirAlvo={abrirAlvo}
          />
        </DetailSection>
      ),
    },
    {
      id: 'movimentos',
      rotulo: 'Movimentos',
      contagem: livro.data?.pages[0]?.meta.total,
      conteudo: livro.isLoading ? (
        <div className="space-y-3" role="status" aria-label="Carregando os movimentos">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : livro.isError ? (
        <ErroCarga
          mensagem="Não foi possível carregar os movimentos."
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
  ]

  return (
    <DetailPage>
      <DetailHeader
        backTo="/almoxarifado/saldos"
        backLabel="Saldos"
        title={detalhe.variante.rotulo}
        meta={
          <>
            <span>{detalhe.variante.tipoPeca.nome}</span>
            <span aria-hidden>·</span>
            <span>{pluralizar(totalDentro, 'peça no almoxarifado', 'peças no almoxarifado')}</span>
            <span aria-hidden>·</span>
            <span>{pluralizar(totalFora, 'peça fora', 'peças fora')}</span>
          </>
        }
      />
      <DetailTabs abas={abas} rotulo="Seções do saldo" />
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

export function SaldoPage() {
  const { varianteId } = useParams()
  const { data, isLoading, error } = useSaldo(varianteId)
  if (isLoading) return <Carregando />
  if (error || !data) {
    return (
      <DetailPage>
        <DetailHeader backTo="/almoxarifado/saldos" backLabel="Saldos" title="Saldo" />
        <ErroDetalhe
          naoEncontrado={isNaoEncontrado(error)}
          mensagemNaoEncontrado="Esta variante não existe ou é controlada por unidade."
          mensagem="Não foi possível carregar o saldo."
        />
      </DetailPage>
    )
  }
  return <Conteudo detalhe={data} />
}
