import type { Kit } from '@becas/shared'
import { DetailHeader, DetailPage } from '@becas/ui'
import { descreverKit } from '../lib/composicao'
import { pluralizar } from '../lib/previa'
import { ComposicaoKit } from './composicao-kit'
import { SituacaoBadge } from './situacao-badge'

/** Kit só para consulta (papéis sem escrita): cabeçalho, dados e composição. */
export function KitLeitura({ kit }: { kit: Kit }) {
  const inativos = new Set<string>()
  for (const item of kit.itens) {
    if (!item.tipoPeca.ativo) inativos.add(item.tipoPeca.nome)
    if (item.modelo && !item.modelo.ativo) inativos.add(item.modelo.nome)
  }
  const composicao = descreverKit(kit)
  return (
    <DetailPage>
      <DetailHeader
        backTo="/catalogo/kits"
        backLabel="Kits"
        title={kit.nome}
        meta={
          <>
            <SituacaoBadge ativo={kit.ativo} />
            <span>{pluralizar(kit.itens.length, 'item', 'itens')}</span>
          </>
        }
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <section className="space-y-2 rounded-lg border bg-card p-4 shadow-card">
          <h2 className="text-base font-semibold">Dados</h2>
          <p className="text-sm text-muted-foreground">{kit.descricao ?? 'Sem descrição.'}</p>
        </section>
        <section
          aria-label="Composição"
          className="space-y-4 rounded-lg border bg-card p-4 shadow-card"
        >
          <h2 className="text-base font-semibold">Composição</h2>
          <ComposicaoKit
            composicao={composicao}
            semObrigatorio={composicao.obrigatorios.length === 0}
            inativos={[...inativos]}
          />
        </section>
      </div>
    </DetailPage>
  )
}
