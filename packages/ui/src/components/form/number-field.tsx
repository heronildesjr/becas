import { cloneElement, type ReactElement } from 'react'
import type { Control, FieldValues, Path } from 'react-hook-form'
import { Controller } from 'react-hook-form'
import { Input } from '../ui/input'
import { Field } from './field'

/**
 * Envolve o input e o sufixo. O `Field` injeta `aria-describedby` no filho
 * direto; aqui ele é repassado ao input de dentro.
 */
function ComSufixo({
  sufixo,
  children,
  'aria-describedby': descritoPor,
}: {
  sufixo?: string
  children: ReactElement<{ 'aria-describedby'?: string }>
  'aria-describedby'?: string
}) {
  return (
    <div className="flex items-center gap-2">
      {cloneElement(children, { 'aria-describedby': descritoPor })}
      {sufixo && <span className="shrink-0 text-sm text-muted-foreground">{sufixo}</span>}
    </div>
  )
}

interface NumberFieldProps<T extends FieldValues> {
  control: Control<T>
  name: Path<T>
  label?: string
  min?: number
  max?: number
  step?: number
  /** Unidade ao lado do campo: "dias", "cm". */
  sufixo?: string
  placeholder?: string
  description?: string
  required?: boolean
  disabled?: boolean
}

/**
 * Número simples (quantidade, dias, medida). Vazio vira `null`, e não
 * `undefined`: o Controller troca `undefined` pelo valor padrão, e o campo
 * voltaria a mostrar o número que acabou de ser apagado.
 */
export function NumberField<T extends FieldValues>({
  control,
  name,
  label,
  min,
  max,
  step,
  sufixo,
  placeholder,
  description,
  required,
  disabled,
}: NumberFieldProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field
          label={label}
          htmlFor={name}
          error={fieldState.error?.message}
          description={description}
          required={required}
        >
          <ComSufixo sufixo={sufixo}>
            <Input
              id={name}
              ref={field.ref}
              name={field.name}
              type="number"
              inputMode={step && step < 1 ? 'decimal' : 'numeric'}
              min={min}
              max={max}
              step={step}
              placeholder={placeholder}
              disabled={disabled}
              aria-required={required || undefined}
              aria-invalid={!!fieldState.error}
              value={typeof field.value === 'number' ? field.value : ''}
              onChange={(e) =>
                field.onChange(e.target.value === '' ? null : e.target.valueAsNumber)
              }
              onBlur={field.onBlur}
            />
          </ComSufixo>
        </Field>
      )}
    />
  )
}
