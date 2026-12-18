import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { criarFornecedorSchema, type CriarFornecedorInput, type Fornecedor } from '@becas/shared'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  TextField,
  useDescarteProtegido,
} from '@becas/ui'
import { aplicarErrosDoServidor } from '@/lib/form-error'
import { mensagemDeErro } from '@/lib/http-error'
import { useAtualizarFornecedor, useCriarFornecedor } from '../api/fornecedores.api'

function Formulario({
  fornecedor,
  onFechar,
  aoSalvar,
}: {
  fornecedor: Fornecedor | null
  onFechar: () => void
  aoSalvar?: (fornecedor: Fornecedor) => void
}) {
  const criar = useCriarFornecedor()
  const atualizar = useAtualizarFornecedor()
  const { control, handleSubmit, setError, formState } = useForm<CriarFornecedorInput>({
    resolver: zodResolver(criarFornecedorSchema),
    defaultValues: { nome: fornecedor?.nome ?? '', contato: fornecedor?.contato ?? '' },
  })
  const cancelar = useDescarteProtegido(formState.isDirty, onFechar)

  const enviar = handleSubmit(async (dados) => {
    try {
      if (fornecedor) {
        await atualizar.mutateAsync({ id: fornecedor.id, dados })
        toast.success('Fornecedor atualizado.')
      } else {
        const criado = await criar.mutateAsync(dados)
        toast.success('Fornecedor criado.')
        aoSalvar?.(criado)
      }
      onFechar()
    } catch (e) {
      if (!aplicarErrosDoServidor<CriarFornecedorInput>(e, setError, ['nome', 'contato'])) {
        toast.error(mensagemDeErro(e, 'Não foi possível salvar o fornecedor.'))
      }
    }
  })

  return (
    <form onSubmit={(e) => void enviar(e)} noValidate className="space-y-4">
      <TextField control={control} name="nome" label="Nome" autoComplete="off" required />
      <TextField
        control={control}
        name="contato"
        label="Contato"
        autoComplete="off"
        description="Telefone, e-mail ou o que ajudar a encontrar o fornecedor."
      />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={cancelar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={formState.isSubmitting}>
          {formState.isSubmitting && <LoaderCircle className="animate-spin" aria-hidden />}
          {fornecedor ? 'Salvar' : 'Criar fornecedor'}
        </Button>
      </DialogFooter>
    </form>
  )
}

interface Props {
  aberto: boolean
  /** `'criar'` ou o fornecedor a editar. Mantido ao fechar, para a animação de saída. */
  alvo: 'criar' | Fornecedor
  onOpenChange: (aberto: boolean) => void
  /** Chamado com o fornecedor recém-criado (o assistente de entrada o seleciona). */
  aoCriar?: (fornecedor: Fornecedor) => void
}

export function FornecedorFormDialog({ aberto, alvo, onOpenChange, aoCriar }: Props) {
  const editando = alvo === 'criar' ? null : alvo
  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{editando ? 'Editar fornecedor' : 'Novo fornecedor'}</DialogTitle>
          <DialogDescription>
            {editando
              ? `Dados de ${editando.nome}.`
              : 'Quem vende as peças. Aparece nas entradas por compra.'}
          </DialogDescription>
        </DialogHeader>
        <Formulario
          key={editando?.id ?? 'novo'}
          fornecedor={editando}
          onFechar={() => onOpenChange(false)}
          aoSalvar={aoCriar}
        />
      </DialogContent>
    </Dialog>
  )
}
