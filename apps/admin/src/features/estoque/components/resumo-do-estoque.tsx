import { BellRing, ClipboardCheck, ClipboardList, Shirt } from 'lucide-react'
import { StatCard } from '@becas/ui'
// caminhos diretos (não os barris): o Início entra no pacote principal
import { usePodeNoAlmoxarifado } from '@/features/almoxarifado/lib/use-pode-no-almoxarifado'
import { useMontaveis, useResumoEstoque } from '../api/painel.api'
import { textoDoTotal } from '../lib/apresentacao-montaveis'
import { usePodeNoEstoque } from '../lib/use-pode-no-estoque'

/**
 * Resumo do estoque no Início: montáveis do primeiro kit ativo, abaixo do mínimo, reavaliações
 * e contagens abertas. Cada cartão leva à tela do assunto quando o papel a enxerga.
 */
export function ResumoDoEstoque() {
  const podePainel = usePodeNoEstoque('lerPainel')
  const podeAlertas = usePodeNoEstoque('lerAlertas')
  const podeContar = usePodeNoEstoque('contar')
  const podeReavaliar = usePodeNoAlmoxarifado('operar')
  const resumo = useResumoEstoque({ enabled: podePainel })
  const montaveis = useMontaveis({ enabled: podePainel })
  if (!podePainel) return null

  const kit = montaveis.data?.[0]
  const porCor = kit?.cores[0]
  const r = resumo.data
  const falhou = resumo.isError || montaveis.isError

  return (
    <section aria-labelledby="resumo-estoque" className="space-y-3">
      <h2 id="resumo-estoque" className="text-base font-semibold">
        Estoque hoje
      </h2>
      {falhou && (
        <p className="text-sm text-muted-foreground">
          Parte do resumo não carregou. Os números completos estão no painel de estoque.
        </p>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          titulo={kit ? `Becas completas agora (${kit.kit.nome})` : 'Becas completas agora'}
          icone={Shirt}
          carregando={montaveis.isPending}
          valor={porCor ? porCor.recortes.AGORA.total : '-'}
          descricao={
            porCor
              ? `${textoDoTotal(porCor.recortes.ACERVO.total)} no acervo apto total`
              : 'Nenhum kit ativo'
          }
          href="/estoque/painel"
        />
        <StatCard
          titulo="Abaixo do mínimo"
          icone={BellRing}
          carregando={resumo.isPending}
          valor={r?.abaixoDoMinimo ?? '-'}
          descricao="Variantes com aptas abaixo do mínimo"
          estado={r && r.abaixoDoMinimo > 0 ? 'atencao' : 'normal'}
          textoAtencao="Repor ou rever o mínimo"
          href={podeAlertas ? '/estoque/alertas' : undefined}
        />
        <StatCard
          titulo="Reavaliações pendentes"
          icone={ClipboardCheck}
          carregando={resumo.isPending}
          valor={r?.reavaliacoesPendentes ?? '-'}
          descricao="Peças esperando decisão de condição"
          href={podeReavaliar ? '/almoxarifado/reavaliacao' : undefined}
        />
        <StatCard
          titulo="Contagens abertas"
          icone={ClipboardList}
          carregando={resumo.isPending}
          valor={r?.contagensAbertas ?? '-'}
          descricao="Inventários em contagem ou em revisão"
          href={podeContar ? '/estoque/inventarios' : undefined}
        />
      </div>
    </section>
  )
}
