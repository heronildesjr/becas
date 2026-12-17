import { useId } from 'react'
import type { Control, FieldValues, Path } from 'react-hook-form'
import { Controller } from 'react-hook-form'
import { Checkbox } from '../ui/checkbox'
import { Label } from '../ui/label'

interface CheckboxFieldProps<T extends FieldValues> {
  control: Control<T>
  name: Path<T>
  label: string
  description?: string
  disabled?: boolean
}

/** Caixa de marcação com o rótulo à direita; descrição e erro ligados por `aria-describedby`. */
export function CheckboxField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  disabled,
}: CheckboxFieldProps<T>) {
  const descriptionId = useId()
  const errorId = useId()
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const describedBy =
          [description ? descriptionId : undefined, fieldState.error ? errorId : undefined]
            .filter(Boolean)
            .join(' ') || undefined
        return (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <Checkbox
                id={name}
                ref={field.ref}
                name={field.name}
                checked={field.value === true}
                onCheckedChange={(marcado) => field.onChange(marcado === true)}
                onBlur={field.onBlur}
                disabled={disabled}
                aria-invalid={!!fieldState.error}
                aria-describedby={describedBy}
              />
              <Label htmlFor={name} className="font-normal">
                {label}
              </Label>
            </div>
            {description && (
              <p id={descriptionId} className="text-xs text-muted-foreground">
                {description}
              </p>
            )}
            {fieldState.error && (
              <p id={errorId} className="text-sm text-destructive">
                {fieldState.error.message}
              </p>
            )}
          </div>
        )
      }}
    />
  )
}
