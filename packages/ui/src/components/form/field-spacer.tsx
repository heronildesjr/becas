import type { ReactNode } from 'react'
import { cn } from '../../lib/utils'
import { Label } from '../ui/label'

/**
 * Alinha um controle SEM rótulo (botão, ícone) com a linha do input de um
 * `Field` vizinho: repete a estrutura rótulo e gap com um rótulo invisível, em
 * vez de margens chutadas a olho, que erram quando o campo ao lado tem
 * descrição, erro ou muda de tipografia.
 *
 * O container em volta deve ser `items-start` para o filho não esticar.
 */
export function FieldSpacer({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <Label aria-hidden className="invisible">
        &nbsp;
      </Label>
      {children}
    </div>
  )
}
