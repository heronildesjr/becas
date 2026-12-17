import { zodResolver } from '@hookform/resolvers/zod'
import { CircleAlert, LoaderCircle } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { loginSchema, type LoginInput } from '@becas/shared'
import { Button, TextField } from '@becas/ui'
import { mensagemDeErro } from '@/lib/http-error'
import { entrar } from '../api/auth.api'

export function LoginForm() {
  const [erro, setErro] = useState<string | null>(null)
  const { control, handleSubmit, formState } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', senha: '' },
  })

  const enviar = handleSubmit(async (dados) => {
    setErro(null)
    try {
      await entrar(dados)
    } catch (e) {
      setErro(mensagemDeErro(e, 'Não foi possível entrar. Tente de novo.'))
    }
  })

  return (
    <form onSubmit={(e) => void enviar(e)} noValidate className="space-y-4">
      <TextField
        control={control}
        name="email"
        label="E-mail"
        type="email"
        autoComplete="username"
        placeholder="voce@exemplo.com"
        required
      />
      <TextField
        control={control}
        name="senha"
        label="Senha"
        type="password"
        autoComplete="current-password"
        required
      />
      {erro && (
        <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {erro}
        </p>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={formState.isSubmitting}>
        {formState.isSubmitting && <LoaderCircle className="animate-spin" aria-hidden />}
        {formState.isSubmitting ? 'Entrando' : 'Entrar'}
      </Button>
    </form>
  )
}
