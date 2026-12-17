import type { Control, FieldValues, Path } from 'react-hook-form'
import { Controller } from 'react-hook-form'
import { Input } from '../ui/input'
import { Field } from './field'

const CONECTORES = new Set(['de', 'da', 'do', 'das', 'dos', 'e'])

/** Capitalização de nome próprio ("joão DA silva" vira "João da Silva"). */
export function toTitleName(value: string): string {
  return value
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trimStart()
    .split(' ')
    .map((w, i) => (w && i > 0 && CONECTORES.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ')
}

interface TextFieldProps<T extends FieldValues> {
  control: Control<T>
  name: Path<T>
  label?: string
  placeholder?: string
  required?: boolean
  /** Capitaliza como nome próprio ao sair do campo. */
  capitalize?: boolean
  description?: string
  autoComplete?: string
  type?: string
  disabled?: boolean
}

export function TextField<T extends FieldValues>({
  control,
  name,
  label,
  placeholder,
  required,
  capitalize,
  description,
  autoComplete,
  type,
  disabled,
}: TextFieldProps<T>) {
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
          <Input
            id={name}
            ref={field.ref}
            name={field.name}
            aria-required={required || undefined}
            type={type}
            placeholder={placeholder}
            autoComplete={autoComplete}
            disabled={disabled}
            aria-invalid={!!fieldState.error}
            value={typeof field.value === 'string' ? field.value : ''}
            onChange={field.onChange}
            onBlur={(e) => {
              if (capitalize && e.target.value) {
                field.onChange(toTitleName(e.target.value))
              }
              field.onBlur()
            }}
          />
        </Field>
      )}
    />
  )
}
