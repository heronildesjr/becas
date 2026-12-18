import { BellRing, ClipboardCheck, Layers, PackageCheck, Shirt, Wallet, Wrench } from 'lucide-react'
import { formatarCentavos, RECORTES, type Recorte } from '@becas/shared'
import { DetailTabs, ErroCarga, PageHeader, StatCard, useFiltrosUrl } from '@becas/ui'
import { usePodeNoAlmoxarifado } from '@/features/almoxarifado'
import {
  AbaComposicao,
  corEscolhida,
  kitEscolhido,
  textoDoTotal,
  useMontaveis,
  usePodeNoEstoque,
  useResumoEstoque,
} from '@/features/estoque'

const FILTROS_PADRAO = { kit: '', cor: '', recorte: 'AGORA' }

function recorteDaUrl(valor: string): Recorte {
  return RECORTES.find((r) => r === valor) ?? 'AGORA'
}

export function PainelPage() {
  const resumo = useResumoEstoque()
  const montaveis = useMontaveis()
  const filtros = useFiltrosUrl(FILTROS_PADRAO)
  const podeAlertas = usePodeNoEstoque('lerAlertas')
  const podeReavaliar = usePodeNoAlmoxarifado('operar')

  const kits = montaveis.data ?? []
  const kit = kitEscolhido(kits, filtros.valores.kit || null)
  const porCor = kit ? corEscolhida(kit, filtros.valores.cor || null) : undefined
  const recorte = recorteDaUrl(filtros.valores.recorte)
  const r = resumo.data

  return (
    <div className="space-y-6">
      <PageHeader
        title="Painel de estoque"
        description="Becas completas montáveis, peça-gargalo e os números do acervo"
      />

      <section aria-label="Resumo do estoque" className="space-y-3">
        {resumo.isError && (
          <ErroCarga
            mensagem="Não foi possível carregar o resumo do estoque."
            onTentar={() => void resumo.refetch()}
          />
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <StatCard
            titulo={kit ? `Becas completas agora (${kit.kit.nome})` : 'Becas completas agora'}
            icone={Shirt}
            carregando={montaveis.isPending}
            valor={porCor ? porCor.recortes.AGORA.total : '-'}
            descricao={
              porCor
                ? `${textoDoTotal(porCor.recortes.ACERVO.total)} no acervo apto total${porCor.cor ? `, cor ${porCor.cor}` : ''}`
                : 'Nenhum kit ativo'
            }
          />
          <StatCard
            titulo="Abaixo do mínimo"
            icone={BellRing}
            carregando={resumo.isPending}
            valor={r?.abaixoDoMinimo ?? '-'}
            descricao="Variantes com aptas abaixo do mínimo definido"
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
            titulo="Em higienização"
            icone={Layers}
            carregando={resumo.isPending}
            valor={r?.presos.higienizacao ?? '-'}
            descricao="Peças fora do estoque disponível"
          />
          <StatCard
            titulo="Em manutenção"
            icone={Wrench}
            carregando={resumo.isPending}
            valor={r?.presos.manutencao ?? '-'}
            descricao="Não entram em nenhum recorte de montáveis"
          />
          {r?.valorAcervo !== undefined ? (
            <StatCard
              titulo="Valor do acervo"
              icone={Wallet}
              valor={formatarCentavos(r.valorAcervo)}
              descricao={`${r.pecas} peças no acervo, pelo custo de entrada`}
            />
          ) : (
            <StatCard
              titulo="Peças no acervo"
              icone={PackageCheck}
              carregando={resumo.isPending}
              valor={r?.pecas ?? '-'}
              descricao="Sem extraviadas e baixadas"
            />
          )}
        </div>
      </section>

      <DetailTabs
        rotulo="Seções do painel"
        abas={[
          {
            id: 'composicao',
            rotulo: 'Composição',
            conteudo: montaveis.isError ? (
              <ErroCarga
                mensagem="Não foi possível calcular as becas montáveis."
                onTentar={() => void montaveis.refetch()}
              />
            ) : montaveis.isPending ? (
              <p className="text-sm text-muted-foreground">Calculando as becas montáveis…</p>
            ) : (
              <AbaComposicao
                kits={kits}
                kit={kit}
                cor={porCor?.cor ?? null}
                recorte={recorte}
                onKit={(id) => filtros.definir('kit', id)}
                onCor={(cor) => filtros.definir('cor', cor)}
                onRecorte={(novo) => filtros.definir('recorte', novo)}
              />
            ),
          },
        ]}
      />
    </div>
  )
}
