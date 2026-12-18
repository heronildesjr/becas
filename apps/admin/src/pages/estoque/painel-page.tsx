import { BellRing, ClipboardCheck, Layers, PackageCheck, Shirt, Wallet, Wrench } from 'lucide-react'
import { formatarCentavos, MESES_PADRAO_BLOCO, RECORTES, type Recorte } from '@becas/shared'
import { DetailTabs, ErroCarga, PageHeader, StatCard, useFiltrosUrl } from '@becas/ui'
import { usePodeNoAlmoxarifado } from '@/features/almoxarifado'
import {
  AbaAcervo,
  AbaComposicao,
  AbaInventario,
  AbaMovimento,
  PARAMETRO_MESES,
  mesesDaUrl,
  corEscolhida,
  kitEscolhido,
  legendaDoValorDoAcervo,
  legendaDosMontaveis,
  useMontaveis,
  usePodeNoEstoque,
  useResumoEstoque,
} from '@/features/estoque'

const FILTROS_PADRAO = {
  kit: '',
  cor: '',
  recorte: 'AGORA',
  [PARAMETRO_MESES.paradas]: String(MESES_PADRAO_BLOCO.paradas),
  [PARAMETRO_MESES.acuracidade]: String(MESES_PADRAO_BLOCO.acuracidade),
  [PARAMETRO_MESES.perdas]: String(MESES_PADRAO_BLOCO.perdas),
}

function recorteDaUrl(valor: string): Recorte {
  return RECORTES.find((r) => r === valor) ?? 'AGORA'
}

export function PainelPage() {
  const resumo = useResumoEstoque()
  const montaveis = useMontaveis()
  const filtros = useFiltrosUrl(FILTROS_PADRAO)
  const podeAlertas = usePodeNoEstoque('lerAlertas')
  const podeReavaliar = usePodeNoAlmoxarifado('operar')
  const podeVerCusto = usePodeNoEstoque('lerCusto')

  const kits = montaveis.data ?? []
  const kit = kitEscolhido(kits, filtros.valores.kit || null)
  const porCor = kit ? corEscolhida(kit, filtros.valores.cor || null) : undefined
  const recorte = recorteDaUrl(filtros.valores.recorte)
  const r = resumo.data
  const meses = (bloco: keyof typeof PARAMETRO_MESES) =>
    mesesDaUrl(filtros.valores[PARAMETRO_MESES[bloco]], MESES_PADRAO_BLOCO[bloco])
  const definirMeses = (bloco: keyof typeof PARAMETRO_MESES) => (valor: number) =>
    filtros.definir(PARAMETRO_MESES[bloco], String(valor))
  // com o resumo em erro, cada cartão diz que não carregou em vez de afirmar a legenda sob um "-"
  const estadoDoResumo = (normal: 'normal' | 'atencao') => (resumo.isError ? 'erro' : normal)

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
          {/* falha de carga não é "nenhum kit": o cartão diz que não carregou (F3-PAINEL-01) */}
          <StatCard
            titulo="Becas completas agora"
            icone={Shirt}
            carregando={montaveis.isPending}
            estado={montaveis.isError ? 'erro' : 'normal'}
            valor={porCor ? porCor.recortes.AGORA.total : '-'}
            descricao={kit && porCor ? legendaDosMontaveis(kit, porCor) : 'Nenhum kit ativo'}
          />
          <StatCard
            titulo="Abaixo do mínimo"
            icone={BellRing}
            carregando={resumo.isPending}
            valor={r?.abaixoDoMinimo ?? '-'}
            descricao="Variantes com aptas abaixo do mínimo definido"
            estado={estadoDoResumo(
              podeAlertas && r !== undefined && r.abaixoDoMinimo > 0 ? 'atencao' : 'normal',
            )}
            textoAtencao="Repor ou rever o mínimo"
            href={podeAlertas ? '/estoque/alertas' : undefined}
          />
          <StatCard
            titulo="Reavaliações pendentes"
            icone={ClipboardCheck}
            carregando={resumo.isPending}
            valor={r?.reavaliacoesPendentes ?? '-'}
            estado={estadoDoResumo('normal')}
            descricao="Peças esperando decisão de condição"
            href={podeReavaliar ? '/almoxarifado/reavaliacao' : undefined}
          />
          <StatCard
            titulo="Em higienização"
            icone={Layers}
            carregando={resumo.isPending}
            valor={r?.presos.higienizacao ?? '-'}
            estado={estadoDoResumo('normal')}
            descricao="Peças fora do estoque disponível"
          />
          <StatCard
            titulo="Em manutenção"
            icone={Wrench}
            carregando={resumo.isPending}
            valor={r?.presos.manutencao ?? '-'}
            estado={estadoDoResumo('normal')}
            descricao="Não entram em nenhum recorte de montáveis"
          />
          {/* o cartão se decide pelo papel, não pela resposta: não troca ao carregar (F3-PAINEL-14) */}
          {podeVerCusto ? (
            <StatCard
              titulo="Valor do acervo"
              icone={Wallet}
              carregando={resumo.isPending}
              estado={estadoDoResumo('normal')}
              valor={r?.valorAcervo !== undefined ? formatarCentavos(r.valorAcervo) : '-'}
              descricao={r ? legendaDoValorDoAcervo(r.pecas, r.pecasSemCusto) : undefined}
            />
          ) : (
            <StatCard
              titulo="Peças no acervo"
              icone={PackageCheck}
              carregando={resumo.isPending}
              estado={estadoDoResumo('normal')}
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
          { id: 'acervo', rotulo: 'Acervo', conteudo: <AbaAcervo podeVerCusto={podeVerCusto} /> },
          {
            id: 'movimento',
            rotulo: 'Movimento',
            conteudo: (
              <AbaMovimento
                meses={{
                  paradas: meses('paradas'),
                  perdas: meses('perdas'),
                  onParadas: definirMeses('paradas'),
                  onPerdas: definirMeses('perdas'),
                }}
              />
            ),
          },
          {
            id: 'inventario',
            rotulo: 'Inventário',
            conteudo: (
              <AbaInventario meses={meses('acuracidade')} onMeses={definirMeses('acuracidade')} />
            ),
          },
        ]}
      />
    </div>
  )
}
