import { cloneElement, isValidElement, useId, type ReactNode } from 'react'
import { cn } from '../../lib/utils'
import { Label } from '../ui/label'

/**
 * Classe base do input, reutilizada pelos inputs com máscara para manter a
 * aparência consistente. Raio `rounded-md`: o shape lock reserva `rounded-lg`
 * para cards, dialogs e popovers.
 */
export const inputClassName =
  'h-8 w-full min-w-0 rounded-md pointer-coarse:h-10 border border-input bg-transparent px-2.5 py-1 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30'

interface FieldProps {
  label?: string
  htmlFor?: string
  error?: string
  description?: string
  required?: boolean
  children: ReactNode
  className?: string
}

/** Wrapper padrão de campo: rótulo, controle e descrição ou erro. */
export function Field({
  label,
  htmlFor,
  error,
  description,
  required,
  children,
  className,
}: FieldProps) {
  const errorId = useId()
  const descriptionId = useId()
  // Liga a mensagem de erro ao controle por aria-describedby quando o filho é
  // um único elemento (caso padrão: Input, Textarea e afins).
  const content =
    (error || description) && isValidElement<{ 'aria-describedby'?: string }>(children)
      ? cloneElement(children, {
          'aria-describedby': [
            children.props['aria-describedby'],
            description ? descriptionId : undefined,
            error ? errorId : undefined,
          ]
            .filter(Boolean)
            .join(' '),
        })
      : children
  return (
    // Coluna flex, não grid: em `sm:grid-cols-N` o campo é esticado até a
    // altura do vizinho, e linhas de grid `auto` dividiriam essa sobra, o que
    // desalinhava rótulo e input ao lado de um campo sem descrição. No flex a
    // sobra fica no fim e tudo alinha pelo topo.
    <div className={cn('flex min-w-0 flex-col gap-2', className)}>
      {label && (
        <Label htmlFor={htmlFor}>
          {label}
          {required && (
            <span aria-hidden="true" className="text-destructive">
              {' '}
              *
            </span>
          )}
        </Label>
      )}
      {content}
      {description && (
        <p id={descriptionId} className="text-xs text-muted-foreground">
          {description}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
