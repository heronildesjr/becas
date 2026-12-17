import { LoaderCircle } from 'lucide-react'

export function FullscreenLoader() {
  return (
    <div role="status" className="flex min-h-svh items-center justify-center">
      <LoaderCircle className="size-6 animate-spin text-muted-foreground" aria-hidden />
      <span className="sr-only">Carregando</span>
    </div>
  )
}
