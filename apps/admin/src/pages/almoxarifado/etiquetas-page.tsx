import { Printer, TriangleAlert, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { STATUS_UNIDADE, ROTULO_STATUS, rotuloCaminho, type UnidadeResumo } from '@becas/shared'
import {
  Button,
  ErroCarga,
  EmptyState,
  FilterSelect,
  PageHeader,
  Skeleton,
  useFiltrosUrl,
  type FilterOption,
} from '@becas/ui'
import { TODOS, useTodosTipos } from '@/features/catalogo'
import {
  CHAVE_PREFERENCIAS_DE_ETIQUETAS,
  FolhaDeEtiquetas,
  LIMITE_DE_ETIQUETAS,
  OpcoesDeEtiqueta,
  PADROES_DE_FILTRO_DE_ETIQUETAS,
  comDeslocamento,
  deslocamentoDoModelo,
  escalaDaPrevia,
  expandirCopias,
  gerarImagens,
  incluiBarras,
  interpretarPreferencias,
  lerOrigem,
  normalizarInicio,
  origemTemConsulta,
  pluralizar,
  resumirImpressao,
  useGeradorDeCodigos,
  useLocais,
  useLote,
  useUnidadesParaEtiquetas,
  type EtiquetaParaImprimir,
  type ModeloDeFolha,
  type PreferenciasDeEtiquetas,
} from '@/features/almoxarifado'

function lerPreferenciasGuardadas(): PreferenciasDeEtiquetas {
  try {
    return interpretarPreferencias(localStorage.getItem(CHAVE_PREFERENCIAS_DE_ETIQUETAS))
  } catch {
    return interpretarPreferencias(null)
  }
}

function guardarPreferencias(p: PreferenciasDeEtiquetas): void {
  try {
    localStorage.setItem(CHAVE_PREFERENCIAS_DE_ETIQUETAS, JSON.stringify(p))
  } catch {
    // Sem armazenamento: o ajuste vale só nesta sessão.
  }
}

/** Tamanho e cor primeiro: se a linha não couber, o que se corta é o fim do nome do modelo. */
function pecaEmUmaLinha(u: UnidadeResumo): string {
  const { tamanho, cor, modelo } = u.variante
  return `${tamanho.rotulo} · ${cor} · ${modelo.nome}`
}

export function EtiquetasPage() {
  const [params] = useSearchParams()
  const origem = useMemo(() => lerOrigem(params), [params])
  const filtros = useFiltrosUrl(PADROES_DE_FILTRO_DE_ETIQUETAS)
  const [prefs, setPrefs] = useState(lerPreferenciasGuardadas)
  const [inicio, setInicio] = useState(1)
  const [copias, setCopias] = useState(1)
  const [removidos, setRemovidos] = useState<{ origem: string; ids: readonly string[] }>({
    origem: '',
    ids: [],
  })
  const listaRef = useRef<HTMLUListElement>(null)

  const modelo = prefs.modelo
  const deslocamento = deslocamentoDoModelo(prefs, modelo)
  const barras = prefs.barras
  const chaveDaOrigem = JSON.stringify(origem)
  const idsRemovidos = useMemo(
    () => (removidos.origem === chaveDaOrigem ? removidos.ids : []),
    [removidos, chaveDaOrigem],
  )

  const tipos = useTodosTipos()
  const { data: locais = [] } = useLocais()
  const { data: lote } = useLote(origem.tipo === 'lote' ? origem.loteId : undefined)
  const consulta = useUnidadesParaEtiquetas(origem, LIMITE_DE_ETIQUETAS)
  const { gerador, falhou } = useGeradorDeCodigos()

  const carregadas = useMemo(() => consulta.data?.itens ?? [], [consulta.data])
  const visiveis = useMemo(
    () => carregadas.filter((u) => !idsRemovidos.includes(u.id)),
    [carregadas, idsRemovidos],
  )
  const expandido = useMemo(() => expandirCopias(visiveis, copias), [visiveis, copias])
  const etiquetas = useMemo<EtiquetaParaImprimir[]>(
    () =>
      expandido.lista.map((u, i) => ({
        chave: `${u.id}:${i}`,
        codigo: u.codigo,
        peca: pecaEmUmaLinha(u),
      })),
    [expandido.lista],
  )
  const imagens = useMemo(
    () => (gerador ? gerarImagens(gerador, [...new Set(etiquetas.map((e) => e.codigo))]) : null),
    [gerador, etiquetas],
  )

  const inicioEfetivo = normalizarInicio(inicio, modelo)
  const resumo = resumirImpressao(etiquetas.length, modelo, inicioEfetivo, deslocamento)
  const excedeu = (consulta.data?.total ?? 0) > carregadas.length
  const pronto = etiquetas.length > 0 && imagens !== null

  function mudarPrefs(proximas: PreferenciasDeEtiquetas) {
    setPrefs(proximas)
    guardarPreferencias(proximas)
  }

  function remover(u: UnidadeResumo) {
    const indice = visiveis.findIndex((v) => v.id === u.id)
    const vizinha = visiveis[indice + 1] ?? visiveis[indice - 1]
    setRemovidos({ origem: chaveDaOrigem, ids: [...idsRemovidos, u.id] })
    requestAnimationFrame(() => {
      const botao = vizinha
        ? listaRef.current?.querySelector<HTMLElement>(`[data-remover="${vizinha.id}"]`)
        : null
      ;(botao ?? document.getElementById('conteudo'))?.focus()
    })
  }

  const opcoesTipo: FilterOption[] = [
    { value: TODOS, label: 'Todos os tipos de peça' },
    ...tipos.map((t) => ({ value: t.id, label: t.nome })),
  ]
  const opcoesLocal: FilterOption[] = [
    { value: TODOS, label: 'Todos os locais' },
    ...locais.map((l) => ({ value: l.id, label: rotuloCaminho(l.caminho) })),
  ]
  const opcoesStatus: FilterOption[] = [
    { value: TODOS, label: 'Todos (sem baixadas)' },
    ...STATUS_UNIDADE.map((s) => ({ value: s, label: ROTULO_STATUS[s] })),
  ]

  const avisos: string[] = []
  if (excedeu) {
    avisos.push(
      `A consulta tem ${consulta.data?.total ?? 0} unidades: só as ${LIMITE_DE_ETIQUETAS} primeiras entram. Refine os filtros ou imprima em partes.`,
    )
  }
  if (expandido.cortadas > 0) {
    avisos.push(
      `Limite de ${LIMITE_DE_ETIQUETAS} etiquetas por vez: ${pluralizar(expandido.cortadas, 'etiqueta ficou', 'etiquetas ficaram')} de fora. Reduza as cópias ou remova unidades.`,
    )
  }
  if (consulta.data && consulta.data.naoEncontrados.length > 0) {
    avisos.push(
      `Sem etiqueta: ${consulta.data.naoEncontrados.join(', ')} (não existe ou foi baixada).`,
    )
  }

  return (
    <div className="space-y-6">
      <div className="space-y-6 print:hidden">
        <PageHeader
          title="Etiquetas"
          description="QR e código de barras das unidades, em folha de etiquetas ou rolo"
          actions={
            <Button type="button" disabled={!pronto} onClick={() => window.print()}>
              <Printer aria-hidden />
              Imprimir
            </Button>
          }
        />

        <section
          aria-labelledby="et-origem"
          className="space-y-3 rounded-lg border bg-card p-4 shadow-card"
        >
          <h2 id="et-origem" className="text-sm font-semibold">
            1. Quais unidades
          </h2>
          {origem.tipo === 'lote' && (
            <p className="text-sm">
              Unidades do lote {lote ? lote.numero : ''}.{' '}
              <Link to="/almoxarifado/etiquetas" className="underline underline-offset-4">
                Escolher por filtros
              </Link>
            </p>
          )}
          {origem.tipo === 'codigos' && (
            <p className="text-sm">
              {pluralizar(origem.codigos.length, 'código pedido', 'códigos pedidos')}.{' '}
              <Link to="/almoxarifado/etiquetas" className="underline underline-offset-4">
                Escolher por filtros
              </Link>
            </p>
          )}
          {origem.tipo === 'filtros' && (
            <div className="flex flex-wrap items-center gap-2">
              <FilterSelect
                placeholder="Tipo de peça"
                value={filtros.valores.tipoPecaId || TODOS}
                onChange={(v) => filtros.definir('tipoPecaId', v === TODOS ? '' : v)}
                options={opcoesTipo}
              />
              <FilterSelect
                placeholder="Local"
                value={filtros.valores.localId || TODOS}
                onChange={(v) => filtros.definir('localId', v === TODOS ? '' : v)}
                options={opcoesLocal}
              />
              <FilterSelect
                placeholder="Status"
                value={filtros.valores.status || TODOS}
                onChange={(v) => filtros.definir('status', v === TODOS ? '' : v)}
                options={opcoesStatus}
              />
              {filtros.filtrado && (
                <Button type="button" variant="outline" onClick={filtros.limpar}>
                  Limpar filtros
                </Button>
              )}
            </div>
          )}
          {origem.tipo === 'filtros' && !origemTemConsulta(origem) && (
            <p className="text-sm text-muted-foreground">
              Escolha um tipo de peça, um local ou um status. Para etiquetar um lote, abra a entrada
              e use Imprimir etiquetas; para uma peça, use a ação na lista de unidades.
            </p>
          )}
        </section>

        <section
          aria-labelledby="et-opcoes"
          className="space-y-3 rounded-lg border bg-card p-4 shadow-card"
        >
          <h2 id="et-opcoes" className="text-sm font-semibold">
            2. Folha e opções
          </h2>
          <OpcoesDeEtiqueta
            modelo={modelo}
            aoMudarModelo={(m: ModeloDeFolha) => mudarPrefs({ ...prefs, modelo: m })}
            inicio={inicioEfetivo}
            aoMudarInicio={setInicio}
            copias={copias}
            aoMudarCopias={setCopias}
            barras={barras}
            aoMudarBarras={(ligado) => mudarPrefs({ ...prefs, barras: ligado })}
            deslocamento={deslocamento}
            aoMudarDeslocamento={(d) => mudarPrefs(comDeslocamento(prefs, modelo, d))}
          />
        </section>

        <section
          aria-labelledby="et-lista"
          className="space-y-3 rounded-lg border bg-card p-4 shadow-card"
        >
          <h2 id="et-lista" className="text-sm font-semibold">
            3. O que será impresso
          </h2>
          <p role="status" className="text-sm font-medium">
            {consulta.isFetching && !consulta.data
              ? 'Carregando as unidades…'
              : falhou
                ? 'Não foi possível carregar o gerador de códigos.'
                : resumo}
          </p>
          {avisos.length > 0 && (
            <ul className="space-y-1 text-sm">
              {avisos.map((a) => (
                <li key={a} className="flex items-start gap-1.5 text-warning">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>{a}</span>
                </li>
              ))}
            </ul>
          )}
          {consulta.isLoading && origemTemConsulta(origem) ? (
            <div role="status" aria-label="Carregando as unidades" className="space-y-2">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ) : consulta.isError ? (
            <ErroCarga
              mensagem="Não foi possível carregar as unidades."
              onTentar={() => void consulta.refetch()}
            />
          ) : visiveis.length === 0 ? (
            origemTemConsulta(origem) && (
              <EmptyState
                title="Nenhuma unidade para etiquetar."
                description="Mude os filtros ou escolha outro lote."
              />
            )
          ) : (
            <ul
              ref={listaRef}
              aria-label="Unidades a etiquetar"
              className="scrollbar-themed max-h-72 divide-y overflow-y-auto rounded-md border"
            >
              {visiveis.map((u) => (
                <li key={u.id} className="flex items-center gap-3 px-3 py-1.5">
                  <span className="w-24 shrink-0 font-mono text-sm font-medium">{u.codigo}</span>
                  <span className="min-w-0 flex-1 truncate text-sm">{u.variante.rotulo}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    data-remover={u.id}
                    aria-label={`Remover ${u.codigo} da impressão`}
                    onClick={() => remover(u)}
                  >
                    <X aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <p className="text-sm text-muted-foreground">
          Na janela de impressão, use escala 100% e desligue cabeçalhos e rodapés. Recomendamos o
          Chrome ou o Edge.
        </p>
      </div>

      <section aria-labelledby="et-previa" className="space-y-3">
        <h2 id="et-previa" className="text-sm font-semibold print:hidden">
          Prévia
        </h2>
        {etiquetas.length === 0 ? (
          <p className="text-sm text-muted-foreground print:hidden">
            A prévia aparece quando houver unidades.
          </p>
        ) : (
          <FolhaDeEtiquetas
            modelo={modelo}
            etiquetas={etiquetas}
            inicio={inicioEfetivo}
            deslocamento={deslocamento}
            barras={incluiBarras(modelo, barras)}
            imagens={imagens}
            escala={escalaDaPrevia(modelo)}
          />
        )}
      </section>
    </div>
  )
}
