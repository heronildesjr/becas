import { FullscreenLoader } from '@becas/ui'
import { Navigate, useLocation } from 'react-router'
import { destinoAposLogin } from '@/features/auth/destino'
import { LoginForm } from '@/features/auth/components/login-form'
import { useAuth } from '@/features/auth'
import { AuthLayout } from '@/layouts/auth-layout'

export function LoginPage() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'carregando') return <FullscreenLoader />
  if (status === 'autenticado') {
    return <Navigate to={destinoAposLogin(location.state)} replace />
  }

  return (
    <AuthLayout>
      <div className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight">Entrar</h1>
        <p className="text-sm text-muted-foreground">Acesse com o e-mail e a senha da equipe.</p>
      </div>
      <LoginForm />
      <p className="text-sm text-pretty text-muted-foreground">
        Esqueceu a senha? Peça a um administrador para redefinir.
      </p>
    </AuthLayout>
  )
}
