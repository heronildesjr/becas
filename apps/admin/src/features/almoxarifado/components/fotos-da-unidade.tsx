import { useState } from 'react'
import { Button, ErroCarga, Skeleton } from '@becas/ui'
import { useMovimentosDaUnidade } from '../api/unidades.api'
import { fotosDoLivro } from '../lib/linha-do-tempo'
import { FotoMiniatura } from './foto-miniatura'
import { FotoVisualizador } from './foto-visualizador'

/** Aba "Fotos" da ficha: todas as fotos dos movimentos da unidade, cada uma com a legenda. */
export function FotosDaUnidade({ unidadeId }: { unidadeId: string }) {
  const consulta = useMovimentosDaUnidade(unidadeId, { comFotos: true })
  const [aberta, setAberta] = useState<number | null>(null)

  if (consulta.isLoading) {
    return (
      <div className="flex gap-2" role="status" aria-label="Carregando as fotos">
        <Skeleton className="size-20" />
        <Skeleton className="size-20" />
      </div>
    )
  }
  if (consulta.isError) {
    return (
      <ErroCarga
        mensagem="Não foi possível carregar as fotos."
        onTentar={() => void consulta.refetch()}
      />
    )
  }
  const fotos = fotosDoLivro(consulta.data?.pages.flatMap((p) => p.data) ?? [])
  if (fotos.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Nenhuma foto ainda. As fotos entram na mudança de condição, na restauração, no envio para
        manutenção e na baixa.
      </p>
    )
  }
  return (
    <div className="space-y-4">
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-3">
        {fotos.map((foto, i) => (
          <li key={foto.id} className="space-y-1">
            <FotoMiniatura
              url={foto.url}
              alt={foto.alt}
              rotuloAmpliar={`Ampliar foto ${i + 1} de ${fotos.length}: ${foto.legenda}`}
              onAmpliar={() => setAberta(i)}
              onRecarregar={() => void consulta.refetch()}
            />
            <p className="text-xs text-pretty text-muted-foreground">{foto.legenda}</p>
          </li>
        ))}
      </ul>
      {consulta.hasNextPage && (
        <Button
          type="button"
          variant="outline"
          disabled={consulta.isFetchingNextPage}
          onClick={() => void consulta.fetchNextPage()}
        >
          Carregar mais
        </Button>
      )}
      <FotoVisualizador
        fotos={fotos}
        indice={aberta}
        onIndice={setAberta}
        onRecarregar={() => void consulta.refetch()}
      />
    </div>
  )
}
