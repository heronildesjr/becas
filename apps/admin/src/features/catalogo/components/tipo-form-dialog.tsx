import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import {
  CONDICOES_MINIMAS,
  DESCRICAO_RASTREIO,
  RASTREIOS,
  ROTULO_CONDICAO,
  ROTULO_RASTREIO,
  type TipoPeca,
} from '@becas/shared'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  NumberField,
  SelectField,
  TextField,
  useDescarteProtegido,
  type SelectOption,
} from '@becas/ui'
import { aplicarErrosDoServidor } from '@/lib/form-error'
import { ErroApi, mensagemDeErro } from '@/lib/http-error'
import { useOpcoesGrades, AVISO_LIMITE_OPCOES } from '../api/opcoes.api'
import { useAtualizarTipoPeca, useCriarTipoPeca } from '../api/tipos.api'
import {
  tipoFormParaApi,
  tipoFormSchema,
  valoresIniciaisDoTipo,
  type TipoFormValues,
} from '../lib/tipo-form'

const OPCOES_RASTREIO: SelectOption[] = RASTREIOS.map((r) => ({
  value: r,
  label: ROTULO_RASTREIO[r],
}))
const OPCOES_CONDICAO: SelectOption[] = CONDICOES_MINIMAS.map((c) => ({
  value: c,
  label: ROTULO_CONDICAO[c],
}))

const CAMPOS = [
  'nome',
  'rastreio',
  'gradeId',
  'condicaoMinLocacao',
  'limiaresTexto',
  'prepDias',
  'higienizacaoDias',
] as const

/** O servidor fala em `limiaresReavaliacao`; no formulário o campo é o texto. */
function comCampoDoFormulario(e: unknown): unknown {
  if (!(e instanceof ErroApi)) return e
  return new ErroApi(
    e.status,
    e.message,
    e.code,
    e.details.map((d) => (d.path === 'limiaresReavaliacao' ? { ...d, path: 'limiaresTexto' } : d)),
  )
}

function Formulario({ tipo, onFechar }: { tipo: TipoPeca | null; onFechar: () => void }) {
  const criar = useCriarTipoPeca()
  const atualizar = useAtualizarTipoPeca()
  const grades = useOpcoesGrades()

  const { control, handleSubmit, setError, setValue, formState } = useForm<TipoFormValues>({
    resolver: zodResolver(tipoFormSchema),
    defaultValues: valoresIniciaisDoTipo(tipo, { gradeId: '' }),
  })
  const cancelar = useDescarteProtegido(formState.isDirty, onFechar)
  const rastreio = useWatch({ control, name: 'rastreio' })
  const porQuantidade = rastreio === 'QUANTIDADE'
  const gradeTravada = tipo !== null && tipo.totalVariantes > 0

  const opcoesGrade: SelectOption[] = grades.itens.map((g) => ({
    value: g.id,
    label: `${g.nome} (${g.tamanhos.length} ${g.tamanhos.length === 1 ? 'tamanho' : 'tamanhos'})`,
  }))
  // A grade atual do tipo pode estar inativa e fora da lista de escolha.
  if (tipo && !opcoesGrade.some((o) => o.value === tipo.gradeId)) {
    opcoesGrade.unshift({
      value: tipo.gradeId,
      label: `${tipo.grade.nome}${tipo.grade.ativo ? '' : ' (inativa)'}`,
    })
  }

  const descricaoGrade = gradeTravada
    ? 'Não pode mudar: já existem variantes nos tamanhos desta grade.'
    : grades.truncado
      ? `Peça sem tamanho? Use uma grade de tamanho único. ${AVISO_LIMITE_OPCOES}`
      : 'Peça sem tamanho? Use uma grade de tamanho único.'

  const enviar = handleSubmit(async (valores) => {
    try {
      const dados = tipoFormParaApi(valores)
      if (tipo) {
        await atualizar.mutateAsync({
          id: tipo.id,
          dados: { ...dados, gradeId: dados.gradeId === tipo.gradeId ? undefined : dados.gradeId },
        })
        toast.success('Tipo de peça atualizado.')
      } else {
        await criar.mutateAsync(dados)
        toast.success('Tipo de peça criado.')
      }
      onFechar()
    } catch (e) {
      if (!aplicarErrosDoServidor<TipoFormValues>(comCampoDoFormulario(e), setError, CAMPOS)) {
        toast.error(
          mensagemDeErro(
            e,
            tipo ? 'Não foi possível salvar o tipo.' : 'Não foi possível criar o tipo.',
          ),
        )
      }
    }
  })

  return (
    <form onSubmit={(e) => void enviar(e)} noValidate className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <TextField control={control} name="nome" label="Nome" autoComplete="off" required />
        </div>
        <div className="sm:col-span-2">
          <SelectField
            control={control}
            name="rastreio"
            label="Rastreio"
            options={OPCOES_RASTREIO}
            description={DESCRICAO_RASTREIO[rastreio]}
            required
            onValueChange={(valor) => {
              if (valor === 'QUANTIDADE') {
                setValue('limiaresTexto', '', { shouldDirty: true, shouldValidate: false })
              }
            }}
          />
        </div>
        <div className="sm:col-span-2">
          <SelectField
            control={control}
            name="gradeId"
            label="Grade"
            options={opcoesGrade}
            placeholder={grades.isLoading ? 'Carregando…' : 'Escolha a grade'}
            description={descricaoGrade}
            disabled={gradeTravada}
            required
          />
        </div>
        <div className="sm:col-span-2">
          <SelectField
            control={control}
            name="condicaoMinLocacao"
            label="Condição mínima para locação"
            options={OPCOES_CONDICAO}
            description="Peças abaixo desta condição não contam como aptas."
            required
          />
        </div>
        <div className="sm:col-span-2">
          <TextField
            control={control}
            name="limiaresTexto"
            label="Limiares de reavaliação"
            placeholder="10, 25"
            autoComplete="off"
            disabled={porQuantidade}
            description={
              porQuantidade
                ? 'Tipos por quantidade não têm contador de usos.'
                : 'Usos a partir dos quais o sistema sugere reavaliar a peça. Separe por vírgula. Vazio: sem sugestão.'
            }
          />
        </div>
        <NumberField
          control={control}
          name="prepDias"
          label="Dias de preparação"
          sufixo="dias"
          min={0}
          max={30}
          required
        />
        <NumberField
          control={control}
          name="higienizacaoDias"
          label="Dias de higienização"
          sufixo="dias"
          min={0}
          max={60}
          required
        />
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={cancelar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={formState.isSubmitting}>
          {formState.isSubmitting && <LoaderCircle className="animate-spin" aria-hidden />}
          {tipo ? 'Salvar' : 'Criar tipo de peça'}
        </Button>
      </DialogFooter>
    </form>
  )
}

interface Props {
  aberto: boolean
  /** `'criar'` ou o tipo a editar. Mantido ao fechar, para a animação de saída. */
  alvo: 'criar' | TipoPeca
  onOpenChange: (aberto: boolean) => void
}

export function TipoFormDialog({ aberto, alvo, onOpenChange }: Props) {
  const editando = alvo === 'criar' ? null : alvo
  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editando ? 'Editar tipo de peça' : 'Novo tipo de peça'}</DialogTitle>
          <DialogDescription>
            {editando
              ? `Como ${editando.nome} é controlado no almoxarifado.`
              : 'Uma categoria de peça (beca, capelo, faixa) e como ela é controlada.'}
          </DialogDescription>
        </DialogHeader>
        <Formulario
          key={editando?.id ?? 'novo'}
          tipo={editando}
          onFechar={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  )
}
