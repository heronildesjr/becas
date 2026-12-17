import type { CSSProperties } from 'react'
import { useTheme } from 'next-themes'
import { Toaster as Sonner, type ToasterProps } from 'sonner'
import {
  CircleCheckIcon,
  InfoIcon,
  LoaderCircleIcon,
  OctagonXIcon,
  TriangleAlertIcon,
} from 'lucide-react'

const TEMAS: ReadonlyArray<ToasterProps['theme']> = ['light', 'dark', 'system']

/**
 * Toasts no tema do projeto: fundo de popover e só o ícone leva cor semântica
 * (sem richColors, que traria uma paleta fora dos tokens).
 */
function Toaster({ ...props }: ToasterProps) {
  const { theme = 'system' } = useTheme()
  const tema = TEMAS.find((t) => t === theme) ?? 'system'

  return (
    <Sonner
      theme={tema}
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4 text-success" />,
        info: <InfoIcon className="size-4 text-info" />,
        warning: <TriangleAlertIcon className="size-4 text-warning" />,
        error: <OctagonXIcon className="size-4 text-destructive" />,
        loading: <LoaderCircleIcon className="size-4 animate-spin" />,
      }}
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
          '--border-radius': 'var(--radius)',
        } as CSSProperties
      }
      toastOptions={{ classNames: { toast: 'shadow-overlay' } }}
      {...props}
    />
  )
}

export { Toaster }
