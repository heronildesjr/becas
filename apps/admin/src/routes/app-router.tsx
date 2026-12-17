import { createBrowserRouter, RouterProvider } from 'react-router'
import { LoginPage } from '@/pages/login-page'
import { ProtectedRoute } from './protected-route'

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { element: <ProtectedRoute />, children: [{ path: '*', element: null }] },
])

export function AppRouter() {
  return <RouterProvider router={router} />
}
