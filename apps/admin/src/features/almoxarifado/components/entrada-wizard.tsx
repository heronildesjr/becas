import { zodResolver } from '@hookform/resolvers/zod'
import { Plus } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { ROTULO_CONDICAO, ROTULO_TIPO_LOTE, formatarCentavos, type Fornecedor } from '@becas/shared'
import {
  Button,
  ComboboxField,
  DateField,
  DetailHeader,
  DetailPage,
  ResumoRow,
  TextareaField,
  WizardFooter,
  WizardSteps,
  wizardFormProps,
} from '@becas/ui'
import { aplicarErrosDoServidor } from '@/lib/form-error'
import { BloqueioDeSaida } from '@/lib/bloqueio-de-saida'
import { mensagemDeErro, ErroApi } from '@/lib/http-error'
import { buscarFornecedores } from '../api/fornecedores.api'
import { useCriarLote } from '../api/lotes.api'
import { useLocais } from '../api/locais.api'
import {
  CAMPOS_DO_PASSO,
  PASSOS_ENTRADA,
  aplicarTipo,
  entradaFormSchema,
  entradaVazia,
  erroDeEntradaParaForm,
  paraCriarLote,
  primeiroPassoComErro,
  resumirEntrada,
  resumirErrosDosItens,
  type EntradaForm,
} from '../lib/entrada-passos'
import { formatarDataCivil } from '../lib/datas'
import { ROTULO_CONTROLE, pluralizar } from '../lib/rotulos'
import { EntradaItensEditor } from './entrada-itens-editor'
import { FornecedorFormDialog } from './fornecedor-form-dialog'
import { TipoEntradaCampo } from './tipo-entrada-campo'

const CAMPOS_DO_LOTE = ['tipo', 'data', 'fornecedorId', 'obs'] as const

function aoPassoDoFormulario(erros: object): number {
  return Object.keys(erros).some((k) => (CAMPOS_DO_LOTE as readonly string[]).includes(k)) ? 0 : 1
}

/** Assistente de três passos: dados do lote, peças e conferência. */
export function EntradaWizard() {
  const navegar = useNavigate()
  const criar = useCriarLote()
  const { data: locais = [] } = useLocais()
  const [inicial] = useState(() => entradaVazia())
  const [passo, setPasso] = useState(0)
  const [destino, setDestino] = useState<string | null>(null)
  const [recusada, setRecusada] = useState(false)
  const [fornecedorAberto, setFornecedorAberto] = useState(false)
  const [versaoFornecedor, setVersaoFornecedor] = useState(0)
  const [tentou, setTentou] = useState(false)
  const titulo = useRef<HTMLHeadingElement>(null)
  const jaMontou = useRef(false)

  const { control, handleSubmit, setError, setValue, getValues, trigger, formState } =
    useForm<EntradaForm>({
      resolver: zodResolver(entradaFormSchema),
      defaultValues: inicial,
    })
  const valores = useWatch({ control })
  const tipo = useWatch({ control, name: 'tipo' })
  const ultimo = passo === PASSOS_ENTRADA.length - 1

  // Depois de gravar, navega num efeito: com o formulário sujo, navegar direto dispararia o bloqueio.
  useEffect(() => {
    if (destino) void navegar(destino, { replace: true, state: { gravado: true } })
  }, [destino, navegar])

  // Ao trocar de passo, o foco vai ao título do passo (leitor de tela anuncia onde está).
  useEffect(() => {
    if (!jaMontou.current) {
      jaMontou.current = true
      return
    }
    titulo.current?.focus()
  }, [passo])

  function trocarTipo(novo: typeof tipo, anterior: typeof tipo) {
    const proximo = aplicarTipo(getValues(), novo, anterior)
    setValue('fornecedorId', proximo.fornecedorId, { shouldDirty: true })
    setValue('fornecedorRotulo', proximo.fornecedorRotulo)
    setValue('itens', proximo.itens, { shouldDirty: true })
  }

  async function avancar() {
    const campos = CAMPOS_DO_PASSO[passo]
    if (campos === undefined) return
    const valido = await trigger([...campos], { shouldFocus: true })
    if (valido) {
      setTentou(false)
      setPasso((p) => p + 1)
    } else setTentou(true)
  }

  const enviar = handleSubmit(
    async (dados) => {
      try {
        const lote = await criar.mutateAsync(paraCriarLote(dados))
        setDestino(`/almoxarifado/entradas/${lote.id}`)
      } catch (e) {
        const mapeado = erroDeEntradaParaForm(e)
        const aplicou = aplicarErrosDoServidor<EntradaForm>(
          mapeado,
          setError,
          [...CAMPOS_DO_LOTE],
          ['itens'],
        )
        if (aplicou && mapeado instanceof ErroApi) {
          setPasso(primeiroPassoComErro(mapeado.details) ?? 1)
          setRecusada(true)
        } else {
          toast.error(mensagemDeErro(e, 'Não foi possível gravar a entrada.'))
        }
      }
    },
    (erros) => setPasso(aoPassoDoFormulario(erros)),
  )

  const formProps = wizardFormProps({
    isLast: ultimo,
    onNext: () => void avancar(),
    onSubmit: (e) => void enviar(e),
  })
  const aoTeclar = (e: KeyboardEvent<HTMLFormElement>) => {
    // Enter dentro da busca de um combobox escolhe a opção (ou nada): nunca avança o passo.
    if (e.defaultPrevented) return
    if (e.target instanceof Element && e.target.closest('[cmdk-root]')) return
    formProps.onKeyDown(e)
  }

  const itens = valores.itens ?? []
  const errosDosItens = resumirErrosDosItens(formState.errors.itens)
  const resumo = resumirEntrada(
    itens.map((i) => ({
      rastreio: i?.rastreio ?? '',
      qtd: i?.qtd ?? 0,
      custoUnit: i?.custoUnit ?? null,
    })),
  )
  const nomeDoLocal = (id: string | undefined) =>
    locais.find((l) => l.id === id)?.caminho.join(' > ') ?? '-'
  const locaisUsados = new Set(itens.map((i) => i?.localId).filter((id): id is string => !!id))

  return (
    <DetailPage>
      <BloqueioDeSaida ativo={formState.isDirty && destino === null} />
      <DetailHeader backTo="/almoxarifado/entradas" backLabel="Entradas" title="Nova entrada" />
      <WizardSteps steps={[...PASSOS_ENTRADA]} current={passo} />

      <form noValidate className="space-y-4" onSubmit={formProps.onSubmit} onKeyDown={aoTeclar}>
        <section className="space-y-4 rounded-lg border bg-card p-4 shadow-card">
          <h2 ref={titulo} tabIndex={-1} className="text-base font-semibold outline-none">
            {passo + 1}. {PASSOS_ENTRADA[passo]?.label}
          </h2>
          {recusada && (
            <p role="alert" className="rounded-md bg-destructive/12 p-3 text-sm text-destructive">
              O servidor recusou a entrada. Corrija os campos marcados e grave de novo.
            </p>
          )}

          {passo === 0 && (
            <div className="space-y-4">
              <TipoEntradaCampo control={control} onTrocar={trocarTipo} />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <DateField
                  control={control}
                  name="data"
                  label="Data da entrada"
                  required
                  max={inicial.data}
                />
                {tipo === 'COMPRA' && (
                  <div className="space-y-2">
                    <ComboboxField
                      key={versaoFornecedor}
                      control={control}
                      name="fornecedorId"
                      label="Fornecedor"
                      placeholder="Buscar fornecedor"
                      textoVazio="Nenhum fornecedor ativo encontrado."
                      podeLimpar
                      onSearch={async (texto) =>
                        (await buscarFornecedores(texto)).map((f) => ({
                          value: f.id,
                          label: f.nome,
                          descricao: f.contato ?? undefined,
                        }))
                      }
                      selecionadaInicial={
                        getValues('fornecedorId')
                          ? {
                              value: getValues('fornecedorId'),
                              label: getValues('fornecedorRotulo'),
                            }
                          : undefined
                      }
                      onValueChange={(_valor, opcao) =>
                        setValue('fornecedorRotulo', opcao?.label ?? '')
                      }
                      description="Opcional."
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setFornecedorAberto(true)}
                    >
                      <Plus aria-hidden />
                      Cadastrar fornecedor
                    </Button>
                  </div>
                )}
              </div>
              <TextareaField
                control={control}
                name="obs"
                label="Observação"
                maxLength={500}
                description="Opcional. Nota fiscal, origem do acervo, qualquer detalhe útil."
              />
            </div>
          )}

          {passo === 1 && tentou && errosDosItens.length > 0 && (
            <div role="alert" className="rounded-md bg-destructive/12 p-3 text-sm text-destructive">
              <p className="font-medium">
                {pluralizar(errosDosItens.length, 'peça precisa', 'peças precisam')} de correção:
              </p>
              <ul className="mt-1 list-disc pl-5">
                {errosDosItens.map((linha) => (
                  <li key={linha}>{linha}</li>
                ))}
              </ul>
            </div>
          )}

          {passo === 1 && (
            <EntradaItensEditor
              control={control}
              errors={formState.errors}
              setValue={setValue}
              tipo={tipo}
            />
          )}

          {passo === 2 && (
            <div className="space-y-4">
              <dl>
                <ResumoRow label="Tipo" value={ROTULO_TIPO_LOTE[tipo]} />
                <ResumoRow label="Data" value={formatarDataCivil(valores.data)} />
                {tipo === 'COMPRA' && (
                  <ResumoRow label="Fornecedor" value={valores.fornecedorRotulo || '-'} />
                )}
                <ResumoRow label="Itens" value={resumo.itens} />
                <ResumoRow label="Unidades que serão criadas" value={resumo.unidades} />
                <ResumoRow label="Peças que entram em saldo" value={resumo.pecasEmSaldo} />
                <ResumoRow label="Locais" value={locaisUsados.size} />
                <ResumoRow
                  label="Custo total"
                  value={
                    resumo.custoTotal === null
                      ? '-'
                      : `${formatarCentavos(resumo.custoTotal)}${resumo.itensSemCusto > 0 ? ` (${pluralizar(resumo.itensSemCusto, 'item sem custo', 'itens sem custo')})` : ''}`
                  }
                />
              </dl>
              <ul className="divide-y rounded-md border text-sm">
                {itens.map((item, i) => (
                  <li key={i} className="flex flex-wrap justify-between gap-x-4 gap-y-1 px-3 py-2">
                    <span className="font-medium">
                      {item?.qtd ?? 0} × {item?.varianteRotulo}
                    </span>
                    <span className="text-muted-foreground">
                      {item?.condicao ? ROTULO_CONDICAO[item.condicao] : '-'} ·{' '}
                      {item?.rastreio ? ROTULO_CONTROLE[item.rastreio] : '-'} ·{' '}
                      {nomeDoLocal(item?.localId)}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-sm text-muted-foreground">
                Depois de gravado, o lote não pode ser editado.
              </p>
            </div>
          )}
        </section>

        <WizardFooter
          isFirst={passo === 0}
          isLast={ultimo}
          submitting={formState.isSubmitting}
          submitLabel="Gravar entrada"
          onCancel={() => void navegar('/almoxarifado/entradas')}
          onBack={() => setPasso((p) => Math.max(0, p - 1))}
          onNext={() => void avancar()}
        />
      </form>

      {/* Fora do <form>: o envio do diálogo borbulharia até o assistente pela árvore do React. */}
      <FornecedorFormDialog
        aberto={fornecedorAberto}
        alvo="criar"
        onOpenChange={setFornecedorAberto}
        aoCriar={(criado: Fornecedor) => {
          setValue('fornecedorId', criado.id, { shouldDirty: true })
          setValue('fornecedorRotulo', criado.nome)
          setVersaoFornecedor((v) => v + 1)
        }}
      />
    </DetailPage>
  )
}
