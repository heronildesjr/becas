import type { Control, FieldValues, Path } from 'react-hook-form'
import { Controller } from 'react-hook-form'
import { Textarea } from '../ui/textarea'
import { Field } from './field'

interface TextareaFieldProps<T extends FieldValues> {
  control: Control<T>
  name: Path<T>
  label?: string
  placeholder?: string
  required?: boolean
  description?: string
  disabled?: boolean
  rows?: number
  maxLength?: number
}

export function TextareaField<T extends FieldValues>({
  control,
  name,
  label,
  placeholder,
  required,
  description,
  disabled,
  rows = 3,
  maxLength,
}: TextareaFieldProps<T>) {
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
          <Textarea
            id={name}
            ref={field.ref}
            name={field.name}
            rows={rows}
            maxLength={maxLength}
            placeholder={placeholder}
            disabled={disabled}
            aria-required={required || undefined}
            aria-invalid={!!fieldState.error}
            value={typeof field.value === 'string' ? field.value : ''}
            onChange={field.onChange}
            onBlur={field.onBlur}
          />
        </Field>
      )}
    />
  )
}
