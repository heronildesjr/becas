import type { Control, FieldValues, Path } from 'react-hook-form'
import { Controller } from 'react-hook-form'
import { Input } from '../ui/input'
import { Field } from './field'

interface DateFieldProps<T extends FieldValues> {
  control: Control<T>
  name: Path<T>
  label?: string
  /** Menor e maior data aceitas, como "YYYY-MM-DD". */
  min?: string
  max?: string
  description?: string
  required?: boolean
  disabled?: boolean
}

/**
 * Data pelo campo nativo do navegador (teclado e leitor de tela de graça). O valor do formulário é
 * texto "YYYY-MM-DD", ou texto vazio quando o campo está limpo.
 */
export function DateField<T extends FieldValues>({
  control,
  name,
  label,
  min,
  max,
  description,
  required,
  disabled,
}: DateFieldProps<T>) {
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
            type="date"
            // O seletor de calendário é focado dentro do campo: o anel acompanha o campo todo.
            className="focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50"
            min={min}
            max={max}
            disabled={disabled}
            aria-required={required || undefined}
            aria-invalid={!!fieldState.error}
            value={typeof field.value === 'string' ? field.value : ''}
            onChange={(e) => field.onChange(e.target.value)}
            onBlur={field.onBlur}
          />
        </Field>
      )}
    />
  )
}
