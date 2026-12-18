import { useParams, useSearchParams } from 'react-router'
import { DetailHeader, DetailPage, ErroDetalhe, Skeleton } from '@becas/ui'
import {
  KitEditor,
  KitLeitura,
  kitParaDuplicar,
  kitParaForm,
  kitVazio,
  useKit,
  usePodeEscrever,
} from '@/features/catalogo'
import { isNaoEncontrado } from '@/lib/http-error'

function CarregandoKit() {
  return (
    <DetailPage>
      <div className="space-y-3" role="status" aria-label="Carregando o kit">
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-7 w-64" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-56 w-full" />
        </div>
      </div>
    </DetailPage>
  )
}

function ErroKit({ naoEncontrado, mensagem }: { naoEncontrado: boolean; mensagem: string }) {
  return (
    <DetailPage>
      <DetailHeader backTo="/catalogo/kits" backLabel="Kits" title="Kit" />
      <ErroDetalhe
        naoEncontrado={naoEncontrado}
        mensagemNaoEncontrado="Kit não encontrado."
        mensagem={mensagem}
      />
    </DetailPage>
  )
}

/** Editor do kit: `/catalogo/kits/novo` (com `?de=` para duplicar) e `/catalogo/kits/:id`. */
export function KitPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const pode = usePodeEscrever('kits')
  const origemId = id ?? params.get('de') ?? undefined
  const { data: kit, isLoading, error } = useKit(origemId)

  if (origemId !== undefined) {
    if (isLoading) return <CarregandoKit />
    if (error || !kit) {
      return (
        <ErroKit
          naoEncontrado={isNaoEncontrado(error)}
          mensagem="Não foi possível carregar o kit."
        />
      )
    }
  }

  if (id !== undefined && kit) {
    return pode ? (
      <KitEditor key={kit.id} kit={kit} inicial={kitParaForm(kit)} />
    ) : (
      <KitLeitura kit={kit} />
    )
  }
  return (
    <KitEditor
      key={origemId ?? 'novo'}
      kit={null}
      inicial={kit ? kitParaDuplicar(kit) : kitVazio()}
    />
  )
}
