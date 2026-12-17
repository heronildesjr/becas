import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle } from 'lucide-react'
import { useMemo } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import {
  LIMITE_VARIANTES_POR_LOTE,
  gerarVariantesSchema,
  type GerarVariantesInput,
  type Grade,
  type Modelo,
} from '@becas/shared'
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Label,
  SelectField,
  Skeleton,
  useDebouncedValue,
  useDescarteProtegido,
  type SelectOption,
} from '@becas/ui'
import { aplicarErrosDoServidor } from '@/lib/form-error'
import { ErroApi, mensagemDeErro } from '@/lib/http-error'
import { AVISO_LIMITE_OPCOES, useOpcoesModelos, useTodasGrades } from '../api/opcoes.api'
import { useGerarVariantes, usePreviaVariantes } from '../api/variantes.api'
import { CoresInput } from './cores-input'
import { pluralizar } from '../lib/previa'
import { PreviaLote } from './previa-lote'

const CAMPOS = ['modeloId', 'tamanhoIds', 'cores'] as const

/** O servidor aponta `tamanhoIds.2` ou `cores.1`; no formulário o erro fica no grupo todo. */
function agruparNosCampos(e: unknown): unknown {
  if (!(e instanceof ErroApi)) return e
  const detalhes = e.details.map((d) => {
    if (d.path.startsWith('tamanhoIds.')) return { ...d, path: 'tamanhoIds' }
    if (d.path.startsWith('cores.')) return { ...d, path: 'cores' }
    return d
  })
  const unicos = detalhes.filter(
    (d, i) => detalhes.findIndex((o) => o.path === d.path && o.message === d.message) === i,
  )
  return new ErroApi(e.status, e.message, e.code, unicos)
}

function gradeDoModelo(modelo: Modelo | undefined, grades: readonly Grade[]): Grade | undefined {
  return modelo ? grades.find((g) => g.id === modelo.tipoPeca.gradeId) : undefined
}

/** Grade de um tamanho só já vem marcada. */
function tamanhosIniciais(grade: Grade | undefined): string[] {
  return grade && grade.tamanhos.length === 1 && grade.tamanhos[0] ? [grade.tamanhos[0].id] : []
}

interface FormularioProps {
  modelos: readonly Modelo[]
  modelosTruncados: boolean
  grades: readonly Grade[]
  modeloIdInicial: string | undefined
  onFechar: () => void
}

function Formulario({
  modelos,
  modelosTruncados,
  grades,
  modeloIdInicial,
  onFechar,
}: FormularioProps) {
  const gerar = useGerarVariantes()
  const modeloInicial = modelos.find((m) => m.id === modeloIdInicial)

  const { control, handleSubmit, setError, setValue, formState } = useForm<GerarVariantesInput>({
    resolver: zodResolver(gerarVariantesSchema),
    defaultValues: {
      modeloId: modeloInicial?.id ?? '',
      tamanhoIds: tamanhosIniciais(gradeDoModelo(modeloInicial, grades)),
      cores: [],
    },
  })
  const cancelar = useDescarteProtegido(formState.isDirty, onFechar)

  const modeloId = useWatch({ control, name: 'modeloId' })
  const tamanhoIds = useWatch({ control, name: 'tamanhoIds' })
  const cores = useWatch({ control, name: 'cores' })

  const modelo = modelos.find((m) => m.id === modeloId)
  const grade = gradeDoModelo(modelo, grades)
  const tamanhosEscolhidos = (grade?.tamanhos ?? []).filter((t) => tamanhoIds.includes(t.id))

  const selecao = useMemo<GerarVariantesInput>(
    () => ({ modeloId, tamanhoIds, cores }),
    [modeloId, tamanhoIds, cores],
  )
  const selecaoCompleta = modeloId !== '' && tamanhoIds.length > 0 && cores.length > 0
  const acimaDoLimite = tamanhoIds.length * cores.length > LIMITE_VARIANTES_POR_LOTE
  const atrasada = useDebouncedValue(selecao, 350)
  const emDia = JSON.stringify(atrasada) === JSON.stringify(selecao)
  const previaQuery = usePreviaVariantes(atrasada, selecaoCompleta && !acimaDoLimite)
  const previa = selecaoCompleta && !acimaDoLimite ? previaQuery.data : undefined
  const previaPronta = previa !== undefined && emDia && !previaQuery.isPlaceholderData
  const erroPrevia =
    selecaoCompleta && !acimaDoLimite && emDia && previaQuery.isError
      ? mensagemDeErro(previaQuery.error, 'Não foi possível calcular a prévia.')
      : null

  const opcoesModelo: SelectOption[] = modelos.map((m) => ({
    value: m.id,
    label: `${m.nome} (${m.tipoPeca.nome})`,
  }))
  const descricaoModelo = modelo
    ? `Tipo de peça: ${modelo.tipoPeca.nome}. Grade: ${grade?.nome ?? 'não encontrada'}.${modelosTruncados ? ` ${AVISO_LIMITE_OPCOES}` : ''}`
    : modelosTruncados
      ? AVISO_LIMITE_OPCOES
      : undefined

  const novas = previa?.novas ?? 0
  const rotuloEnvio = previaPronta
    ? `Criar ${pluralizar(novas, 'variante', 'variantes')}`
    : 'Criar variantes'

  const enviar = handleSubmit(async (dados) => {
    try {
      const resultado = await gerar.mutateAsync(dados)
      const criadas = `${pluralizar(resultado.criadas, 'variante criada', 'variantes criadas')}.`
      const existentes =
        resultado.existentes > 0
          ? ` ${resultado.existentes === 1 ? '1 já existia' : `${resultado.existentes} já existiam`}.`
          : ''
      toast.success(`${criadas}${existentes}`)
      onFechar()
    } catch (e) {
      if (!aplicarErrosDoServidor<GerarVariantesInput>(agruparNosCampos(e), setError, CAMPOS)) {
        toast.error(mensagemDeErro(e, 'Não foi possível criar as variantes.'))
      }
    }
  })

  const erroTamanhos = formState.errors.tamanhoIds
  const mensagemTamanhos = erroTamanhos?.message ?? erroTamanhos?.root?.message

  return (
    <form onSubmit={(e) => void enviar(e)} noValidate className="space-y-4">
      <SelectField
        control={control}
        name="modeloId"
        label="Modelo"
        options={opcoesModelo}
        description={descricaoModelo}
        placeholder="Escolha o modelo"
        required
        onValueChange={(valor) => {
          const novoModelo = modelos.find((m) => m.id === valor)
          setValue('tamanhoIds', tamanhosIniciais(gradeDoModelo(novoModelo, grades)), {
            shouldDirty: true,
          })
        }}
      />

      <Controller
        control={control}
        name="tamanhoIds"
        render={({ field }) => (
          <fieldset className="block" aria-describedby="tamanhos-ajuda">
            {/* legend e botões flutuam lado a lado; o resto limpa a flutuação */}
            <legend className="float-left flex min-h-7 items-center p-0 text-sm leading-none font-medium pointer-coarse:min-h-10">
              Tamanhos
              <span aria-hidden="true" className="text-destructive">
                {' '}
                *
              </span>
            </legend>
            {grade && grade.tamanhos.length > 1 && (
              <div className="float-right flex gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => field.onChange(grade.tamanhos.map((t) => t.id))}
                >
                  Marcar todos
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => field.onChange([])}>
                  Limpar
                </Button>
              </div>
            )}
            <div className="clear-both flex flex-col gap-2 pt-2">
              {grade ? (
                <ul className="grid grid-cols-3 gap-x-3 gap-y-2 rounded-md border p-3 sm:grid-cols-5">
                  {grade.tamanhos.map((t) => {
                    const marcado = field.value.includes(t.id)
                    const idCaixa = `tamanho-${t.id}`
                    return (
                      <li key={t.id} className="flex items-center gap-2">
                        <Checkbox
                          id={idCaixa}
                          checked={marcado}
                          aria-invalid={!!mensagemTamanhos}
                          onCheckedChange={(valor) =>
                            field.onChange(
                              valor === true
                                ? [...field.value, t.id]
                                : field.value.filter((id) => id !== t.id),
                            )
                          }
                        />
                        <Label htmlFor={idCaixa} className="font-normal">
                          {t.rotulo}
                        </Label>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className="rounded-md border p-3 text-sm text-muted-foreground">
                  Escolha o modelo para ver os tamanhos da grade dele.
                </p>
              )}
              <p id="tamanhos-ajuda" className="text-xs text-muted-foreground">
                Só aparecem os tamanhos da grade do tipo de peça do modelo.
              </p>
              {mensagemTamanhos && (
                <p role="alert" className="text-sm text-destructive">
                  {mensagemTamanhos}
                </p>
              )}
            </div>
          </fieldset>
        )}
      />

      <Controller
        control={control}
        name="cores"
        render={({ field, fieldState }) => (
          <CoresInput
            ref={field.ref}
            id="cores"
            value={field.value}
            onChange={field.onChange}
            error={fieldState.error?.message ?? fieldState.error?.root?.message}
          />
        )}
      />

      <PreviaLote
        tamanhos={tamanhosEscolhidos}
        cores={cores}
        previa={previa}
        carregando={selecaoCompleta && (previaQuery.isFetching || !emDia)}
        erro={erroPrevia}
        acimaDoLimite={acimaDoLimite && selecaoCompleta}
        limite={LIMITE_VARIANTES_POR_LOTE}
      />

      <DialogFooter>
        <Button type="button" variant="outline" onClick={cancelar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={formState.isSubmitting || (previaPronta && novas === 0)}>
          {formState.isSubmitting && <LoaderCircle className="animate-spin" aria-hidden />}
          {rotuloEnvio}
        </Button>
      </DialogFooter>
    </form>
  )
}

interface Props {
  aberto: boolean
  /** Modelo pré-selecionado (lista filtrada por modelo). */
  modeloIdInicial?: string
  onOpenChange: (aberto: boolean) => void
}

export function VariantesLoteDialog({ aberto, modeloIdInicial, onOpenChange }: Props) {
  const modelos = useOpcoesModelos()
  const grades = useTodasGrades()
  const carregando = modelos.isLoading || grades.isLoading

  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Novas variantes</DialogTitle>
          <DialogDescription>
            Cria de uma vez as combinações de tamanho e cor de um modelo. O que já existe é mantido.
          </DialogDescription>
        </DialogHeader>
        {carregando ? (
          <div className="space-y-3" role="status" aria-label="Carregando">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        ) : (
          <Formulario
            modelos={modelos.itens}
            modelosTruncados={modelos.truncado}
            grades={grades.itens}
            modeloIdInicial={modeloIdInicial}
            onFechar={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
