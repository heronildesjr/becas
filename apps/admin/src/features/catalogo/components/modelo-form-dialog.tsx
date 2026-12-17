import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'
import { criarModeloSchema, type CriarModeloInput, type Modelo } from '@becas/shared'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  SelectField,
  TextField,
  TextareaField,
  useDescarteProtegido,
  type SelectOption,
} from '@becas/ui'
import { aplicarErrosDoServidor } from '@/lib/form-error'
import { mensagemDeErro } from '@/lib/http-error'
import { useAtualizarModelo, useCriarModelo } from '../api/modelos.api'
import { AVISO_LIMITE_OPCOES, useOpcoesTipos } from '../api/opcoes.api'

type ModeloFormValues = z.input<typeof criarModeloSchema>

const CAMPOS = ['tipoPecaId', 'nome', 'descricao'] as const

interface FormularioProps {
  modelo: Modelo | null
  /** Tipo de peça pré-selecionado ao criar (lista filtrada por tipo). */
  tipoPecaIdInicial: string | undefined
  onFechar: () => void
}

function Formulario({ modelo, tipoPecaIdInicial, onFechar }: FormularioProps) {
  const criar = useCriarModelo()
  const atualizar = useAtualizarModelo()
  const tipos = useOpcoesTipos()

  const { control, handleSubmit, setError, formState } = useForm<
    ModeloFormValues,
    undefined,
    CriarModeloInput
  >({
    resolver: zodResolver(criarModeloSchema),
    defaultValues: {
      tipoPecaId: modelo?.tipoPeca.id ?? tipoPecaIdInicial ?? '',
      nome: modelo?.nome ?? '',
      descricao: modelo?.descricao ?? '',
    },
  })
  const cancelar = useDescarteProtegido(formState.isDirty, onFechar)
  const tipoTravado = modelo !== null && modelo.totalVariantes > 0

  const opcoesTipo: SelectOption[] = tipos.itens.map((t) => ({ value: t.id, label: t.nome }))
  // O tipo atual do modelo pode estar inativo e fora da lista de escolha.
  if (modelo && !opcoesTipo.some((o) => o.value === modelo.tipoPeca.id)) {
    opcoesTipo.unshift({
      value: modelo.tipoPeca.id,
      label: `${modelo.tipoPeca.nome}${modelo.tipoPeca.ativo ? '' : ' (inativo)'}`,
    })
  }

  const descricaoTipo = tipoTravado
    ? 'Não pode mudar: o modelo já tem variantes.'
    : tipos.truncado
      ? AVISO_LIMITE_OPCOES
      : undefined

  const enviar = handleSubmit(async (dados) => {
    try {
      if (modelo) {
        await atualizar.mutateAsync({ id: modelo.id, dados })
        toast.success('Modelo atualizado.')
      } else {
        await criar.mutateAsync(dados)
        toast.success('Modelo criado.')
      }
      onFechar()
    } catch (e) {
      if (!aplicarErrosDoServidor<ModeloFormValues>(e, setError, CAMPOS)) {
        toast.error(
          mensagemDeErro(
            e,
            modelo ? 'Não foi possível salvar o modelo.' : 'Não foi possível criar o modelo.',
          ),
        )
      }
    }
  })

  return (
    <form onSubmit={(e) => void enviar(e)} noValidate className="space-y-4">
      <SelectField
        control={control}
        name="tipoPecaId"
        label="Tipo de peça"
        options={opcoesTipo}
        placeholder={tipos.isLoading ? 'Carregando…' : 'Escolha o tipo de peça'}
        description={descricaoTipo}
        disabled={tipoTravado}
        required
      />
      <TextField control={control} name="nome" label="Nome" autoComplete="off" required />
      <TextareaField
        control={control}
        name="descricao"
        label="Descrição"
        maxLength={500}
        description="Opcional. Até 500 caracteres."
      />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={cancelar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={formState.isSubmitting}>
          {formState.isSubmitting && <LoaderCircle className="animate-spin" aria-hidden />}
          {modelo ? 'Salvar' : 'Criar modelo'}
        </Button>
      </DialogFooter>
    </form>
  )
}

interface Props {
  aberto: boolean
  /** `'criar'` ou o modelo a editar. Mantido ao fechar, para a animação de saída. */
  alvo: 'criar' | Modelo
  tipoPecaIdInicial?: string
  onOpenChange: (aberto: boolean) => void
}

export function ModeloFormDialog({ aberto, alvo, tipoPecaIdInicial, onOpenChange }: Props) {
  const editando = alvo === 'criar' ? null : alvo
  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editando ? 'Editar modelo' : 'Novo modelo'}</DialogTitle>
          <DialogDescription>
            {editando
              ? `Modelo de ${editando.tipoPeca.nome}.`
              : 'Um desenho de peça, como "Beca tradicional de cetim". Tamanhos e cores entram como variantes.'}
          </DialogDescription>
        </DialogHeader>
        <Formulario
          key={editando?.id ?? 'novo'}
          modelo={editando}
          tipoPecaIdInicial={tipoPecaIdInicial}
          onFechar={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  )
}
