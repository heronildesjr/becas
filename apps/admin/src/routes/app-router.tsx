import { FullscreenLoader } from '@becas/ui'
import { createBrowserRouter, RouterProvider } from 'react-router'

const router = createBrowserRouter([{ path: '*', element: <FullscreenLoader /> }])

export function AppRouter() {
  return <RouterProvider router={router} />
}
