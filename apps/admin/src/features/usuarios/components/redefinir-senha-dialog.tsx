import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { redefinirSenhaSchema, type RedefinirSenhaInput, type Usuario } from '@becas/shared'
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
import { useRedefinirSenha } from '../api/usuarios.api'

function Formulario({ usuario, onFechar }: { usuario: Usuario; onFechar: () => void }) {
  const redefinir = useRedefinirSenha()
  const { control, handleSubmit, setError, formState } = useForm<RedefinirSenhaInput>({
    resolver: zodResolver(redefinirSenhaSchema),
    defaultValues: { novaSenha: '' },
  })
  const cancelar = useDescarteProtegido(formState.isDirty, onFechar)

  const enviar = handleSubmit(async (dados) => {
    try {
      await redefinir.mutateAsync({ id: usuario.id, dados })
      toast.success('Senha redefinida. As sessões abertas dessa conta foram encerradas.')
      onFechar()
    } catch (e) {
      if (!aplicarErrosDoServidor(e, setError, ['novaSenha'])) {
        toast.error(mensagemDeErro(e, 'Não foi possível redefinir a senha.'))
      }
    }
  })

  return (
    <form onSubmit={(e) => void enviar(e)} noValidate className="space-y-4">
      <TextField
        control={control}
        name="novaSenha"
        label="Nova senha"
        type="password"
        autoComplete="new-password"
        description="Pelo menos 10 caracteres. Combine a senha com a pessoa por um canal seguro."
        required
      />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={cancelar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={formState.isSubmitting}>
          {formState.isSubmitting && <LoaderCircle className="animate-spin" aria-hidden />}
          Redefinir senha
        </Button>
      </DialogFooter>
    </form>
  )
}

export function RedefinirSenhaDialog({
  aberto,
  usuario,
  onOpenChange,
}: {
  aberto: boolean
  /** Mantido ao fechar, para a animação de saída. */
  usuario: Usuario | null
  onOpenChange: (aberto: boolean) => void
}) {
  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Redefinir senha</DialogTitle>
          <DialogDescription>
            {usuario ? `Defina uma nova senha para ${usuario.nome}.` : ''}
          </DialogDescription>
        </DialogHeader>
        {usuario && <Formulario usuario={usuario} onFechar={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}
