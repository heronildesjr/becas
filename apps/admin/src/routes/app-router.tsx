import { createBrowserRouter, RouterProvider } from 'react-router'
import { AppShell } from '@/layouts/app-shell'
import { ErroPage } from '@/pages/erro-page'
import { InicioPage } from '@/pages/inicio-page'
import { LoginPage } from '@/pages/login-page'
import { NaoEncontradaPage } from '@/pages/nao-encontrada-page'
import { ProtectedRoute } from './protected-route'

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage />, errorElement: <ErroPage /> },
  {
    element: <ProtectedRoute />,
    errorElement: <ErroPage />,
    children: [
      {
        element: <AppShell />,
        children: [
          {
            errorElement: <ErroPage />,
            children: [
              { index: true, element: <InicioPage /> },
              { path: '*', element: <NaoEncontradaPage /> },
            ],
          },
        ],
      },
    ],
  },
])

export function AppRouter() {
  return <RouterProvider router={router} />
}
