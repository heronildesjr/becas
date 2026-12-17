import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { alterarSenhaSchema } from '@becas/shared'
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
import { ErroApi, mensagemDeErro } from '@/lib/http-error'
import { useAlterarSenha } from '../api/auth.api'

const formSchema = alterarSenhaSchema
  .extend({ confirmar: z.string().min(1, { error: 'Repita a nova senha' }) })
  .refine((v) => v.novaSenha === v.confirmar, {
    error: 'As senhas não conferem',
    path: ['confirmar'],
  })

type FormValues = z.infer<typeof formSchema>

function Formulario({ onFechar }: { onFechar: () => void }) {
  const alterar = useAlterarSenha()
  const { control, handleSubmit, setError, formState } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { senhaAtual: '', novaSenha: '', confirmar: '' },
  })
  const cancelar = useDescarteProtegido(formState.isDirty, onFechar)

  const enviar = handleSubmit(async ({ senhaAtual, novaSenha }) => {
    try {
      await alterar.mutateAsync({ senhaAtual, novaSenha })
      toast.success('Senha alterada. As outras sessões foram encerradas.')
      onFechar()
    } catch (e) {
      const detalhe =
        e instanceof ErroApi ? e.details.find((d) => d.path === 'senhaAtual') : undefined
      if (detalhe) setError('senhaAtual', { message: detalhe.message })
      else toast.error(mensagemDeErro(e, 'Não foi possível alterar a senha.'))
    }
  })

  return (
    <form onSubmit={(e) => void enviar(e)} noValidate className="space-y-4">
      <TextField
        control={control}
        name="senhaAtual"
        label="Senha atual"
        type="password"
        autoComplete="current-password"
        required
      />
      <TextField
        control={control}
        name="novaSenha"
        label="Nova senha"
        type="password"
        autoComplete="new-password"
        description="Pelo menos 10 caracteres."
        required
      />
      <TextField
        control={control}
        name="confirmar"
        label="Repita a nova senha"
        type="password"
        autoComplete="new-password"
        required
      />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={cancelar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={formState.isSubmitting}>
          {formState.isSubmitting && <LoaderCircle className="animate-spin" aria-hidden />}
          Alterar senha
        </Button>
      </DialogFooter>
    </form>
  )
}

export function AlterarSenhaDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Alterar senha</DialogTitle>
          <DialogDescription>
            Ao alterar, as outras sessões abertas com a sua conta são encerradas.
          </DialogDescription>
        </DialogHeader>
        <Formulario onFechar={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}
