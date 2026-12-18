import { zodResolver } from '@hookform/resolvers/zod'
import { Copy, LoaderCircle, ToggleLeft, ToggleRight } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { descreverComposicao, type ItemComposicao, type Kit } from '@becas/shared'
import { Button, DetailHeader, DetailPage, TextField, TextareaField } from '@becas/ui'
import { BloqueioDeSaida } from '@/lib/bloqueio-de-saida'
import { aplicarErrosDoServidor } from '@/lib/form-error'
import { mensagemDeErro } from '@/lib/http-error'
import { useAtualizarKit, useCriarKit } from '../api/kits.api'
import { useOpcoesTipos, useTodosModelos, useTodosTipos } from '../api/opcoes.api'
import {
  CONDICAO_PADRAO,
  QUALQUER_MODELO,
  formParaApi,
  kitFormSchema,
  kitParaForm,
  type KitFormInput,
  type KitFormValues,
} from '../lib/kit-form'
import { alterarSituacao } from '../lib/situacao'
import { pluralizar } from '../lib/previa'
import { ComposicaoKit } from './composicao-kit'
import { ConfirmarDesativacao } from './confirmar-desativacao'
import { KitItensEditor } from './kit-itens-editor'
import { SituacaoBadge } from './situacao-badge'

const CAMPOS = ['nome', 'descricao'] as const

interface Props {
  /** Kit gravado; `null` ao criar. */
  kit: Kit | null
  /** Valores iniciais: o kit gravado, uma cópia ou o formulário vazio. */
  inicial: KitFormInput
}

export function KitEditor({ kit, inicial }: Props) {
  const navegar = useNavigate()
  const criar = useCriarKit()
  const atualizar = useAtualizarKit()
  const tipos = useTodosTipos()
  const modelos = useTodosModelos()
  const opcoesTipos = useOpcoesTipos()
  const [destino, setDestino] = useState<string | null>(null)
  const [desativando, setDesativando] = useState(false)

  const { control, handleSubmit, setError, setValue, reset, formState } = useForm<
    KitFormInput,
    undefined,
    KitFormValues
  >({
    resolver: zodResolver(kitFormSchema),
    defaultValues: inicial,
  })
  const itens = useWatch({ control, name: 'itens' })

  // Depois de criar, navega num efeito: com o formulário ainda sujo, navegar direto
  // dispararia o bloqueio de saída.
  useEffect(() => {
    if (destino) void navegar(destino, { replace: true })
  }, [destino, navegar])

  const previa = useMemo(() => {
    const itensComposicao: ItemComposicao[] = []
    const inativos = new Set<string>()
    for (const item of itens) {
      const tipo = tipos.find((t) => t.id === item.tipoPecaId)
      if (!tipo) continue
      const modelo =
        item.modeloId === QUALQUER_MODELO ? null : modelos.find((m) => m.id === item.modeloId)
      if (!tipo.ativo) inativos.add(tipo.nome)
      if (modelo && (!modelo.ativo || !modelo.tipoPeca.ativo)) inativos.add(modelo.nome)
      itensComposicao.push({
        tipoNome: tipo.nome,
        modeloNome: modelo?.nome ?? null,
        qtd: Number.isFinite(item.qtd) ? item.qtd : 1,
        obrigatorio: item.obrigatorio,
        regraCor: item.regraCor,
        corFixa: item.regraCor === 'FIXA' ? item.corFixa : null,
        condicaoMin: item.condicaoMin === CONDICAO_PADRAO ? null : item.condicaoMin,
        condicaoMinTipo: tipo.condicaoMinLocacao,
      })
    }
    return {
      composicao: descreverComposicao(itensComposicao),
      inativos: [...inativos],
      semObrigatorio: itens.length > 0 && !itens.some((i) => i.obrigatorio),
    }
  }, [itens, tipos, modelos])

  const enviar = handleSubmit(async (valores) => {
    const dados = formParaApi(valores)
    try {
      if (kit) {
        const salvo = await atualizar.mutateAsync({ id: kit.id, dados })
        reset(kitParaForm(salvo))
        toast.success('Kit salvo.')
      } else {
        const criado = await criar.mutateAsync(dados)
        toast.success('Kit criado.')
        setDestino(`/catalogo/kits/${criado.id}`)
      }
    } catch (e) {
      if (!aplicarErrosDoServidor<KitFormInput>(e, setError, CAMPOS, ['itens.'])) {
        toast.error(
          mensagemDeErro(
            e,
            kit ? 'Não foi possível salvar o kit.' : 'Não foi possível criar o kit.',
          ),
        )
      }
    }
  })

  function mudarSituacao(ativo: boolean) {
    if (!kit) return
    void alterarSituacao({
      executar: (valor) => atualizar.mutateAsync({ id: kit.id, dados: { ativo: valor } }),
      ativo,
      rotulo: 'Kit',
      feminino: false,
    })
  }

  const acoes = kit ? (
    <>
      <Button asChild variant="outline">
        <Link to={`/catalogo/kits/novo?de=${kit.id}`}>
          <Copy aria-hidden />
          Duplicar
        </Link>
      </Button>
      {kit.ativo ? (
        <Button variant="outline" onClick={() => setDesativando(true)}>
          <ToggleRight aria-hidden />
          Desativar
        </Button>
      ) : (
        <Button variant="outline" onClick={() => mudarSituacao(true)}>
          <ToggleLeft aria-hidden />
          Ativar
        </Button>
      )}
    </>
  ) : undefined

  return (
    <DetailPage>
      <BloqueioDeSaida ativo={formState.isDirty && destino === null} />
      <DetailHeader
        backTo="/catalogo/kits"
        backLabel="Kits"
        title={kit?.nome ?? 'Novo kit'}
        meta={
          kit ? (
            <>
              <SituacaoBadge ativo={kit.ativo} />
              <span>{pluralizar(kit.itens.length, 'item', 'itens')}</span>
            </>
          ) : undefined
        }
        actions={acoes}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <form
          id="kit-form"
          onSubmit={(e) => void enviar(e)}
          noValidate
          className="space-y-4 lg:col-start-1"
        >
          <section className="space-y-4 rounded-lg border bg-card p-4 shadow-card">
            <h2 className="text-base font-semibold">Dados</h2>
            <TextField control={control} name="nome" label="Nome" autoComplete="off" required />
            <TextareaField
              control={control}
              name="descricao"
              label="Descrição"
              maxLength={500}
              description="Opcional. Até 500 caracteres."
            />
          </section>

          <section className="rounded-lg border bg-card p-4 shadow-card">
            <KitItensEditor
              control={control}
              errors={formState.errors}
              setValue={setValue}
              tipos={tipos}
              modelos={modelos}
              truncado={opcoesTipos.truncado}
              submitCount={formState.submitCount}
            />
          </section>
        </form>

        {/* Abaixo de lg a prévia vem antes dos botões; os botões ficam fora do <form> e o ligam por `form`. */}
        <aside
          aria-label="Prévia da composição"
          className="space-y-4 rounded-lg border bg-card p-4 shadow-card lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:sticky lg:top-[4.5rem]"
        >
          <h2 className="text-base font-semibold">Prévia da composição</h2>
          <ComposicaoKit
            composicao={previa.composicao}
            semObrigatorio={previa.semObrigatorio}
            inativos={previa.inativos}
          />
        </aside>

        <div className="flex justify-end gap-2 lg:col-start-1">
          <Button type="button" variant="outline" onClick={() => void navegar('/catalogo/kits')}>
            Cancelar
          </Button>
          <Button type="submit" form="kit-form" disabled={formState.isSubmitting}>
            {formState.isSubmitting && <LoaderCircle className="animate-spin" aria-hidden />}
            {kit ? 'Salvar kit' : 'Criar kit'}
          </Button>
        </div>
      </div>

      <ConfirmarDesativacao
        aberto={desativando}
        titulo={`Desativar ${kit?.nome ?? 'o kit'}?`}
        descricao="O kit deixa de aparecer nas escolhas, mas nada é apagado. Dá para ativar de novo depois."
        onConfirmar={() => mudarSituacao(false)}
        onOpenChange={setDesativando}
      />
    </DetailPage>
  )
}
