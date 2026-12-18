import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle, Plus, Save } from 'lucide-react'
import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import { useForm, useWatch, type Control } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { ROTULO_CONDICAO, qtdContadaSchema, type Contagem } from '@becas/shared'
import {
  Button,
  EmptyState,
  ErroCarga,
  Input,
  Label,
  NumberField,
  Skeleton,
  useDebouncedValue,
} from '@becas/ui'
import { pluralizar } from '@/features/almoxarifado'
import { BloqueioDeSaida } from '@/lib/bloqueio-de-saida'
import { ErroApi, mensagemDeErro } from '@/lib/http-error'
import { useGravarQuantidades, useItensContagem } from '../api/contagens.api'
import { estaCega } from '../lib/contagens'
import {
  alteradasDoRascunho,
  atualizarRascunho,
  linhasDeQuantidade,
  semOsSalvos,
  valoresComRascunho,
  type LinhaDeQuantidade,
  type QuantidadesForm,
  type Rascunho,
} from '../lib/quantidades-form'
import { GrupoEncontradoDialog } from './grupo-encontrado-dialog'

const TAMANHO_DA_PAGINA = 100

const formSchema = z.object({
  valores: z.array(z.object({ qtd: qtdContadaSchema.nullable() })),
})

function LinhaDoGrupo({
  linha,
  indice,
  control,
  cega,
}: {
  linha: LinhaDeQuantidade
  indice: number
  control: Control<QuantidadesForm>
  cega: boolean
}) {
  const situacao = linha.gravada === null ? 'ainda não contado' : `gravado: ${linha.gravada}`
  const sistema = !cega && linha.qtdSistema !== undefined ? `, no sistema: ${linha.qtdSistema}` : ''
  return (
    <li className="p-3 sm:max-w-xl">
      <NumberField
        control={control}
        name={`valores.${indice}.qtd`}
        label={`${linha.rotulo} (${ROTULO_CONDICAO[linha.condicao]})`}
        description={`${linha.localCaminho} · ${situacao}${sistema}`}
        min={0}
        sufixo="peças"
      />
    </li>
  )
}

const ID_SALVAR = 'qtd-salvar'
const ID_ADICIONAR = 'qtd-adicionar'

/** Foca um botão pelo id depois que a tela assentar (o formulário pode ter remontado). */
function focarDepois(id: string) {
  requestAnimationFrame(() => document.getElementById(id)?.focus())
}

function Formulario({
  contagem,
  linhas,
  rascunho,
  setRascunho,
  aoAdicionar,
}: {
  contagem: Contagem
  linhas: LinhaDeQuantidade[]
  rascunho: Rascunho
  setRascunho: Dispatch<SetStateAction<Rascunho>>
  aoAdicionar: () => void
}) {
  const gravar = useGravarQuantidades(contagem.id)
  const [aviso, setAviso] = useState<string | null>(null)
  const { control, handleSubmit, setError } = useForm<QuantidadesForm>({
    resolver: zodResolver(formSchema),
    defaultValues: valoresComRascunho(linhas, rascunho),
  })
  const valores = useWatch({ control, name: 'valores' })
  const cega = estaCega(contagem)

  // o que é digitado vai para o rascunho da página: sobrevive à remontagem do formulário
  useEffect(() => {
    setRascunho((atual) => atualizarRascunho(atual, linhas, { valores }))
  }, [valores, linhas, setRascunho])

  const alteradas = alteradasDoRascunho(rascunho)

  const salvar = handleSubmit(async () => {
    // tudo o que foi digitado, inclusive em outras páginas e buscas
    const enviar = alteradasDoRascunho(rascunho)
    if (enviar.length === 0 || gravar.isPending) return
    setAviso(null)
    try {
      await gravar.mutateAsync(enviar)
      setRascunho((atual) => semOsSalvos(atual, enviar))
      // um só anúncio: o toast (F3-B-02)
      toast.success(`${pluralizar(enviar.length, 'grupo salvo', 'grupos salvos')}.`)
      focarDepois(ID_SALVAR)
    } catch (e) {
      // o índice do servidor é o da lista enviada: volta para a linha da tela
      let aplicou = false
      if (e instanceof ErroApi) {
        for (const detalhe of e.details) {
          const indiceEnviado = /^itens\.(\d+)/.exec(detalhe.path)?.[1]
          const enviada = indiceEnviado === undefined ? undefined : enviar[Number(indiceEnviado)]
          const indiceDaTela = enviada
            ? linhas.findIndex(
                (l) =>
                  l.varianteId === enviada.varianteId &&
                  l.condicao === enviada.condicao &&
                  l.localId === enviada.localId,
              )
            : -1
          if (indiceDaTela >= 0) {
            setError(`valores.${indiceDaTela}.qtd`, { message: detalhe.message })
            aplicou = true
          }
        }
      }
      if (!aplicou) setAviso(mensagemDeErro(e, 'Não foi possível salvar a contagem.'))
    }
  })

  const motivo = gravar.isPending
    ? 'Salvando a contagem.'
    : alteradas.length === 0
      ? 'Digite as quantidades contadas para salvar.'
      : null
  const indisponivel = alteradas.length === 0 || gravar.isPending

  return (
    <form onSubmit={(e) => void salvar(e)} noValidate className="space-y-3">
      <ul className="divide-y rounded-lg border bg-card">
        {linhas.map((linha, indice) => (
          <LinhaDoGrupo
            key={linha.itemId}
            linha={linha}
            indice={indice}
            control={control}
            cega={cega}
          />
        ))}
      </ul>
      {aviso && (
        <p role="alert" className="text-sm text-destructive">
          {aviso}
        </p>
      )}
      <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t bg-background px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:-mx-6 md:px-6">
        <div className="space-y-0.5">
          <p className="text-sm font-medium">
            {alteradas.length === 0
              ? 'Nenhuma alteração'
              : `${pluralizar(alteradas.length, 'grupo alterado', 'grupos alterados')}`}
          </p>
          {motivo && (
            <p id="qtd-porque" className="text-xs text-muted-foreground">
              {motivo}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button id={ID_ADICIONAR} type="button" variant="outline" onClick={aoAdicionar}>
            <Plus aria-hidden />
            Adicionar grupo encontrado
          </Button>
          {/* aria-disabled, não disabled: o botão continua focável durante e depois do envio */}
          <Button
            id={ID_SALVAR}
            type="submit"
            aria-disabled={indisponivel}
            className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
            aria-describedby={motivo ? 'qtd-porque' : undefined}
          >
            {gravar.isPending ? (
              <LoaderCircle className="animate-spin" aria-hidden />
            ) : (
              <Save aria-hidden />
            )}
            Salvar contagem
          </Button>
        </div>
      </div>
    </form>
  )
}

/**
 * Contagem de peças por quantidade: um número por grupo (variante, condição e local) do escopo,
 * em valor absoluto; regravar substitui. Na cega, o número do sistema não aparece. Grupo achado
 * fora do previsto entra por "Adicionar grupo encontrado".
 */
export function ContagemPorQuantidade({
  contagem,
  aoMudarRascunho,
}: {
  contagem: Contagem
  /** Quantos grupos digitados ainda não foram salvos (a página segura o encerramento). */
  aoMudarRascunho?: (pendentes: number) => void
}) {
  const [busca, setBusca] = useState('')
  const [rascunho, setRascunho] = useState<Rascunho>(() => new Map())
  const pendentes = alteradasDoRascunho(rascunho).length
  useEffect(() => {
    aoMudarRascunho?.(pendentes)
  }, [pendentes, aoMudarRascunho])
  const [pagina, setPagina] = useState(1)
  const [adicionando, setAdicionando] = useState(false)
  const termo = useDebouncedValue(busca.trim(), 300)
  const itens = useItensContagem(contagem.id, {
    rastreio: 'QUANTIDADE',
    page: pagina,
    pageSize: TAMANHO_DA_PAGINA,
    q: termo,
  })
  const linhas = itens.data ? linhasDeQuantidade(itens.data.data) : []
  const totalPaginas = itens.data?.meta.totalPages ?? 1
  // o formulário remonta quando o servidor devolve outros números (depois de salvar ou recarregar);
  // o que foi digitado e não salvo volta do rascunho
  const chaveDoForm = linhas.map((l) => `${l.itemId}:${l.gravada ?? '-'}`).join('|')

  return (
    <div className="space-y-3">
      <BloqueioDeSaida ativo={pendentes > 0} />
      <div className="max-w-sm space-y-1.5">
        <Label htmlFor="qtd-busca">Buscar grupo</Label>
        <Input
          id="qtd-busca"
          type="search"
          value={busca}
          onChange={(e) => {
            setBusca(e.target.value)
            setPagina(1)
          }}
          placeholder="Modelo ou cor"
          autoComplete="off"
        />
      </div>
      {itens.isLoading ? (
        <div role="status" aria-label="Carregando os grupos" className="space-y-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : itens.isError ? (
        <ErroCarga
          mensagem="Não foi possível carregar os grupos a contar."
          onTentar={() => void itens.refetch()}
        />
      ) : linhas.length === 0 ? (
        <div className="rounded-lg border border-dashed">
          <EmptyState
            title={
              termo === ''
                ? 'Nenhum grupo de peças por quantidade neste escopo.'
                : 'Nenhum grupo encontrado com esta busca.'
            }
            description="Achou peças que o sistema não esperava aqui? Adicione o grupo encontrado."
            action={
              <Button type="button" variant="outline" onClick={() => setAdicionando(true)}>
                <Plus aria-hidden />
                Adicionar grupo encontrado
              </Button>
            }
          />
        </div>
      ) : (
        <Formulario
          key={chaveDoForm}
          contagem={contagem}
          linhas={linhas}
          rascunho={rascunho}
          setRascunho={setRascunho}
          aoAdicionar={() => setAdicionando(true)}
        />
      )}
      {totalPaginas > 1 && (
        <nav aria-label="Páginas dos grupos" className="flex items-center gap-2 text-sm">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pagina <= 1}
            onClick={() => setPagina((p) => p - 1)}
          >
            Anterior
          </Button>
          <span>
            Página {pagina} de {totalPaginas}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pagina >= totalPaginas}
            onClick={() => setPagina((p) => p + 1)}
          >
            Próxima
          </Button>
          <span className="text-xs text-muted-foreground">
            O que você digitou fica guardado ao trocar de página.
          </span>
        </nav>
      )}
      <GrupoEncontradoDialog
        contagem={contagem}
        aberto={adicionando}
        onOpenChange={(aberto) => {
          setAdicionando(aberto)
          // a recarga remonta o formulário e leva o gatilho junto: o foco volta pelo id
          if (!aberto) focarDepois(ID_ADICIONAR)
        }}
      />
    </div>
  )
}
