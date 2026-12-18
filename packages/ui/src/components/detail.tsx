import { ArrowLeft } from 'lucide-react'
import { useId, type MouseEvent, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Button } from './ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs'

/** Contêiner centralizado da página de detalhe. */
export function DetailPage({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-6xl space-y-4">{children}</div>
}

interface DetailHeaderProps {
  /** Destino do Voltar quando não há histórico do app (link direto, recarga). */
  backTo: string
  backLabel?: string
  title: ReactNode
  /** Metadados ao lado do título (badges, contagens). */
  meta?: ReactNode
  actions?: ReactNode
  /**
   * Id do h1. Com ele o título aceita foco por script (`tabIndex=-1`): para onde a página leva o
   * foco quando a ação que o tinha some da tela.
   */
  tituloId?: string
}

/**
 * Voltar, título, metadados e ações da página. O Voltar é sempre um link
 * para `backTo`; no clique, se a tela foi aberta a partir de outra do app,
 * volta pelo histórico (preserva filtros e página da lista). O histórico só
 * é lido no clique, nunca no render.
 */
export function DetailHeader({
  backTo,
  backLabel = 'Voltar',
  title,
  meta,
  actions,
  tituloId,
}: DetailHeaderProps) {
  const navigate = useNavigate()

  function aoVoltar(evento: MouseEvent<HTMLAnchorElement>) {
    // O React Router numera as entradas do histórico em `idx`; 0 é a primeira.
    const estado = window.history.state as { idx?: number } | null
    if ((estado?.idx ?? 0) > 0) {
      evento.preventDefault()
      void navigate(-1)
    }
  }

  return (
    <div className="space-y-2">
      <Button variant="ghost" size="sm" className="-ml-2" asChild>
        <Link to={backTo} onClick={aoVoltar}>
          <ArrowLeft aria-hidden="true" className="size-4" />
          {backLabel}
        </Link>
      </Button>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h1
            id={tituloId}
            tabIndex={tituloId ? -1 : undefined}
            className="text-xl leading-tight font-semibold break-words outline-none"
          >
            {title}
          </h1>
          {meta && (
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              {meta}
            </div>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  )
}

export interface AbaDetalhe {
  /** Valor que vai para o parâmetro da URL. */
  id: string
  rotulo: string
  /** Número ao lado do rótulo (movimentos, fotos). Omitido, nada aparece. */
  contagem?: number
  conteudo: ReactNode
  /**
   * Mantém o conteúdo montado (escondido) quando a aba não está ativa: para abas com trabalho em
   * andamento (fila de leituras, números digitados) que não pode se perder na troca de aba.
   */
  manterMontada?: boolean
}

export const PARAMETRO_ABA = 'aba'

/** Aba que a URL pede; valor ausente ou desconhecido cai na primeira. */
export function abaAtual(
  parametros: URLSearchParams,
  abas: readonly { id: string }[],
  parametro: string = PARAMETRO_ABA,
): string {
  const pedida = parametros.get(parametro)
  const achada = abas.find((aba) => aba.id === pedida)
  return achada?.id ?? abas[0]?.id ?? ''
}

interface DetailTabsProps {
  abas: readonly AbaDetalhe[]
  /** Nome acessível da lista de abas. */
  rotulo?: string
  /** Parâmetro da URL (padrão `aba`). */
  parametro?: string
}

/**
 * Abas da página de detalhe ligadas ao parâmetro `?aba=` da URL: o link abre na aba certa e o
 * botão Voltar do navegador não acumula uma entrada por clique. A primeira aba é a padrão e não
 * deixa parâmetro na URL.
 */
export function DetailTabs({
  abas,
  rotulo = 'Seções',
  parametro = PARAMETRO_ABA,
}: DetailTabsProps) {
  const [parametros, setParametros] = useSearchParams()
  const atual = abaAtual(parametros, abas, parametro)

  function aoTrocar(id: string) {
    setParametros(
      (anteriores) => {
        const proximos = new URLSearchParams(anteriores)
        if (id === abas[0]?.id) proximos.delete(parametro)
        else proximos.set(parametro, id)
        return proximos
      },
      { replace: true },
    )
  }

  return (
    <Tabs value={atual} onValueChange={aoTrocar}>
      <TabsList aria-label={rotulo}>
        {abas.map((aba) => (
          <TabsTrigger key={aba.id} value={aba.id}>
            {aba.rotulo}
            {aba.contagem !== undefined && (
              <span className="rounded-md bg-muted px-1.5 text-xs text-muted-foreground tabular-nums">
                <span className="sr-only">, </span>
                {aba.contagem}
              </span>
            )}
          </TabsTrigger>
        ))}
      </TabsList>
      {abas.map((aba) => (
        <TabsContent
          key={aba.id}
          value={aba.id}
          {...(aba.manterMontada
            ? { forceMount: true, className: 'data-[state=inactive]:hidden' }
            : {})}
        >
          {aba.conteudo}
        </TabsContent>
      ))}
    </Tabs>
  )
}

interface DetailSectionProps {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  children: ReactNode
}

/** Bloco da página de detalhe: título, descrição, ações à direita e o corpo. */
export function DetailSection({ title, description, actions, children }: DetailSectionProps) {
  const tituloId = useId()
  return (
    <section
      aria-labelledby={tituloId}
      className="space-y-3 rounded-lg border bg-card p-4 text-card-foreground"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h2 id={tituloId} className="text-base leading-tight font-semibold">
            {title}
          </h2>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <div>{children}</div>
    </section>
  )
}
