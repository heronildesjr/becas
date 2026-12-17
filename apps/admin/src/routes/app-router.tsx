import { ESCRITA_CATALOGO } from '@becas/shared'
import { FullscreenLoader } from '@becas/ui'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import { AppShell } from '@/layouts/app-shell'
import { ErroPage } from '@/pages/erro-page'
import { InicioPage } from '@/pages/inicio-page'
import { LoginPage } from '@/pages/login-page'
import { NaoEncontradaPage } from '@/pages/nao-encontrada-page'
import { ProtectedRoute } from './protected-route'
import { RequerPapel } from './requer-papel'

const router = createBrowserRouter([
  {
    path: '/login',
    element: <LoginPage />,
    errorElement: <ErroPage />,
    HydrateFallback: FullscreenLoader,
  },
  {
    element: <ProtectedRoute />,
    errorElement: <ErroPage />,
    HydrateFallback: FullscreenLoader,
    children: [
      {
        element: <AppShell />,
        children: [
          {
            errorElement: <ErroPage />,
            children: [
              { index: true, element: <InicioPage /> },
              {
                path: 'catalogo',
                children: [
                  { index: true, element: <Navigate to="/catalogo/tipos" replace /> },
                  {
                    path: 'tipos',
                    lazy: async () => {
                      const { TiposPage } = await import('@/pages/catalogo/tipos-page')
                      return { Component: TiposPage }
                    },
                  },
                  {
                    path: 'modelos',
                    lazy: async () => {
                      const { ModelosPage } = await import('@/pages/catalogo/modelos-page')
                      return { Component: ModelosPage }
                    },
                  },
                  {
                    path: 'variantes',
                    lazy: async () => {
                      const { VariantesPage } = await import('@/pages/catalogo/variantes-page')
                      return { Component: VariantesPage }
                    },
                  },
                  {
                    path: 'kits',
                    lazy: async () => {
                      const { KitsPage } = await import('@/pages/catalogo/kits-page')
                      return { Component: KitsPage }
                    },
                  },
                  {
                    element: <RequerPapel papeis={ESCRITA_CATALOGO.kits} />,
                    children: [
                      {
                        path: 'kits/novo',
                        lazy: async () => {
                          const { KitPage } = await import('@/pages/catalogo/kit-page')
                          return { Component: KitPage }
                        },
                      },
                    ],
                  },
                  {
                    path: 'kits/:id',
                    lazy: async () => {
                      const { KitPage } = await import('@/pages/catalogo/kit-page')
                      return { Component: KitPage }
                    },
                  },
                  {
                    path: 'grades',
                    lazy: async () => {
                      const { GradesPage } = await import('@/pages/catalogo/grades-page')
                      return { Component: GradesPage }
                    },
                  },
                ],
              },
              {
                element: <RequerPapel papeis={['ADMIN']} />,
                children: [
                  {
                    path: 'usuarios',
                    lazy: async () => {
                      const { UsuariosPage } = await import('@/pages/usuarios-page')
                      return { Component: UsuariosPage }
                    },
                  },
                ],
              },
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
