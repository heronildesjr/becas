import { FullscreenLoader } from '@becas/ui'
import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '@/features/auth'

export function ProtectedRoute() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'carregando') return <FullscreenLoader />
  if (status === 'anonimo') {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }
  return <Outlet />
}
