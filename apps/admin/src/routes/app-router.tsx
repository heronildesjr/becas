import { ESCRITA_CATALOGO, PERMISSOES_ALMOXARIFADO, PERMISSOES_ESTOQUE } from '@becas/shared'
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
                path: 'almoxarifado',
                children: [
                  { index: true, element: <Navigate to="/almoxarifado/unidades" replace /> },
                  {
                    path: 'unidades',
                    lazy: async () => {
                      const { UnidadesPage } = await import('@/pages/almoxarifado/unidades-page')
                      return { Component: UnidadesPage }
                    },
                  },
                  {
                    path: 'unidades/:id',
                    lazy: async () => {
                      const { UnidadePage } = await import('@/pages/almoxarifado/unidade-page')
                      return { Component: UnidadePage }
                    },
                  },
                  {
                    path: 'saldos',
                    lazy: async () => {
                      const { SaldosPage } = await import('@/pages/almoxarifado/saldos-page')
                      return { Component: SaldosPage }
                    },
                  },
                  {
                    path: 'saldos/:varianteId',
                    lazy: async () => {
                      const { SaldoPage } = await import('@/pages/almoxarifado/saldo-page')
                      return { Component: SaldoPage }
                    },
                  },
                  {
                    path: 'locais',
                    lazy: async () => {
                      const { LocaisPage } = await import('@/pages/almoxarifado/locais-page')
                      return { Component: LocaisPage }
                    },
                  },
                  {
                    element: <RequerPapel papeis={PERMISSOES_ALMOXARIFADO.operar} />,
                    children: [
                      {
                        path: 'movimentacao',
                        lazy: async () => {
                          const { MovimentacaoPage } =
                            await import('@/pages/almoxarifado/movimentacao-page')
                          return { Component: MovimentacaoPage }
                        },
                      },
                      {
                        path: 'entradas',
                        lazy: async () => {
                          const { EntradasPage } =
                            await import('@/pages/almoxarifado/entradas-page')
                          return { Component: EntradasPage }
                        },
                      },
                      {
                        path: 'entradas/nova',
                        lazy: async () => {
                          const { EntradaNovaPage } =
                            await import('@/pages/almoxarifado/entrada-nova-page')
                          return { Component: EntradaNovaPage }
                        },
                      },
                      {
                        path: 'entradas/importar',
                        lazy: async () => {
                          const { EntradaImportarPage } =
                            await import('@/pages/almoxarifado/entrada-importar-page')
                          return { Component: EntradaImportarPage }
                        },
                      },
                      {
                        path: 'entradas/:id',
                        lazy: async () => {
                          const { EntradaPage } = await import('@/pages/almoxarifado/entrada-page')
                          return { Component: EntradaPage }
                        },
                      },
                      {
                        path: 'fornecedores',
                        lazy: async () => {
                          const { FornecedoresPage } =
                            await import('@/pages/almoxarifado/fornecedores-page')
                          return { Component: FornecedoresPage }
                        },
                      },
                      {
                        path: 'reavaliacao',
                        lazy: async () => {
                          const { ReavaliacaoPage } =
                            await import('@/pages/almoxarifado/reavaliacao-page')
                          return { Component: ReavaliacaoPage }
                        },
                      },
                      {
                        path: 'etiquetas',
                        lazy: async () => {
                          const { EtiquetasPage } =
                            await import('@/pages/almoxarifado/etiquetas-page')
                          return { Component: EtiquetasPage }
                        },
                      },
                    ],
                  },
                ],
              },
              {
                path: 'estoque',
                children: [
                  { index: true, element: <Navigate to="/estoque/painel" replace /> },
                  {
                    element: <RequerPapel papeis={PERMISSOES_ESTOQUE.lerPainel} />,
                    children: [
                      {
                        path: 'painel',
                        lazy: async () => {
                          const { PainelPage } = await import('@/pages/estoque/painel-page')
                          return { Component: PainelPage }
                        },
                      },
                    ],
                  },
                  {
                    element: <RequerPapel papeis={PERMISSOES_ESTOQUE.contar} />,
                    children: [
                      {
                        path: 'inventarios',
                        lazy: async () => {
                          const { InventariosPage } =
                            await import('@/pages/estoque/inventarios-page')
                          return { Component: InventariosPage }
                        },
                      },
                      {
                        path: 'inventarios/:id',
                        lazy: async () => {
                          const { InventarioPage } = await import('@/pages/estoque/inventario-page')
                          return { Component: InventarioPage }
                        },
                      },
                    ],
                  },
                  {
                    element: <RequerPapel papeis={PERMISSOES_ESTOQUE.lerAlertas} />,
                    children: [
                      {
                        path: 'alertas',
                        lazy: async () => {
                          const { AlertasPage } = await import('@/pages/estoque/alertas-page')
                          return { Component: AlertasPage }
                        },
                      },
                    ],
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
