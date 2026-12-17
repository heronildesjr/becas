import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'
import {
  DESCRICAO_PAPEL,
  PAPEIS_EQUIPE,
  ROTULO_PAPEL,
  criarUsuarioSchema,
  type CriarUsuarioInput,
  type Usuario,
} from '@becas/shared'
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
  useDescarteProtegido,
} from '@becas/ui'
import { aplicarErrosDoServidor } from '@/lib/form-error'
import { ErroApi, mensagemDeErro } from '@/lib/http-error'
import { useAtualizarUsuario, useCriarUsuario } from '../api/usuarios.api'

const OPCOES_PAPEL = PAPEIS_EQUIPE.map((papel) => ({ value: papel, label: ROTULO_PAPEL[papel] }))

const editarSchema = criarUsuarioSchema.pick({ nome: true, papel: true })
type EditarValues = z.infer<typeof editarSchema>

function Rodape({
  enviando,
  rotulo,
  onCancelar,
}: {
  enviando: boolean
  rotulo: string
  onCancelar: () => void
}) {
  return (
    <DialogFooter>
      <Button type="button" variant="outline" onClick={onCancelar}>
        Cancelar
      </Button>
      <Button type="submit" disabled={enviando}>
        {enviando && <LoaderCircle className="animate-spin" aria-hidden />}
        {rotulo}
      </Button>
    </DialogFooter>
  )
}

function FormularioCriar({ onFechar }: { onFechar: () => void }) {
  const criar = useCriarUsuario()
  const { control, handleSubmit, setError, formState } = useForm<CriarUsuarioInput>({
    resolver: zodResolver(criarUsuarioSchema),
    defaultValues: { nome: '', email: '', papel: 'ATENDENTE', senha: '' },
  })
  const cancelar = useDescarteProtegido(formState.isDirty, onFechar)
  const papel = useWatch({ control, name: 'papel' })

  const enviar = handleSubmit(async (dados) => {
    try {
      await criar.mutateAsync(dados)
      toast.success('Usuário criado.')
      onFechar()
    } catch (e) {
      if (e instanceof ErroApi && e.code === 'CONFLITO') {
        setError('email', { message: e.message })
      } else if (!aplicarErrosDoServidor(e, setError, ['nome', 'email', 'papel', 'senha'])) {
        toast.error(mensagemDeErro(e, 'Não foi possível criar o usuário.'))
      }
    }
  })

  return (
    <form onSubmit={(e) => void enviar(e)} noValidate className="space-y-4">
      <TextField
        control={control}
        name="nome"
        label="Nome"
        capitalize
        autoComplete="off"
        required
      />
      <TextField
        control={control}
        name="email"
        label="E-mail"
        type="email"
        autoComplete="off"
        required
      />
      <SelectField
        control={control}
        name="papel"
        label="Papel"
        options={OPCOES_PAPEL}
        description={DESCRICAO_PAPEL[papel]}
        required
      />
      <TextField
        control={control}
        name="senha"
        label="Senha inicial"
        type="password"
        autoComplete="new-password"
        description="Pelo menos 10 caracteres. A pessoa pode trocar depois, no menu da conta."
        required
      />
      <Rodape enviando={formState.isSubmitting} rotulo="Criar usuário" onCancelar={cancelar} />
    </form>
  )
}

function FormularioEditar({
  usuario,
  propriaConta,
  onFechar,
}: {
  usuario: Usuario
  propriaConta: boolean
  onFechar: () => void
}) {
  const atualizar = useAtualizarUsuario()
  const { control, handleSubmit, setError, formState } = useForm<EditarValues>({
    resolver: zodResolver(editarSchema),
    defaultValues: { nome: usuario.nome, papel: usuario.papel },
  })
  const cancelar = useDescarteProtegido(formState.isDirty, onFechar)
  const papel = useWatch({ control, name: 'papel' })

  const enviar = handleSubmit(async (dados) => {
    try {
      await atualizar.mutateAsync({ id: usuario.id, dados })
      toast.success('Usuário atualizado.')
      onFechar()
    } catch (e) {
      if (!aplicarErrosDoServidor(e, setError, ['nome', 'papel'])) {
        toast.error(mensagemDeErro(e, 'Não foi possível atualizar o usuário.'))
      }
    }
  })

  return (
    <form onSubmit={(e) => void enviar(e)} noValidate className="space-y-4">
      <TextField
        control={control}
        name="nome"
        label="Nome"
        capitalize
        autoComplete="off"
        required
      />
      <SelectField
        control={control}
        name="papel"
        label="Papel"
        options={OPCOES_PAPEL}
        disabled={propriaConta}
        description={
          propriaConta ? 'Você não pode alterar o próprio papel.' : DESCRICAO_PAPEL[papel]
        }
        required
      />
      <Rodape enviando={formState.isSubmitting} rotulo="Salvar" onCancelar={cancelar} />
    </form>
  )
}

interface Props {
  aberto: boolean
  /** `'criar'` ou o usuário a editar. Mantido ao fechar, para a animação de saída. */
  alvo: 'criar' | Usuario
  usuarioAtualId: string | undefined
  onOpenChange: (aberto: boolean) => void
}

export function UsuarioFormDialog({ aberto, alvo, usuarioAtualId, onOpenChange }: Props) {
  const editando = alvo === 'criar' ? null : alvo
  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editando ? 'Editar usuário' : 'Novo usuário'}</DialogTitle>
          <DialogDescription>
            {editando
              ? `Conta de ${editando.email}.`
              : 'Crie o acesso de uma pessoa da equipe e escolha o papel dela.'}
          </DialogDescription>
        </DialogHeader>
        {editando ? (
          <FormularioEditar
            key={editando.id}
            usuario={editando}
            propriaConta={editando.id === usuarioAtualId}
            onFechar={() => onOpenChange(false)}
          />
        ) : (
          <FormularioCriar onFechar={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  )
}
