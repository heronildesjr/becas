import type { Control, FieldValues, Path } from 'react-hook-form'
import { Controller } from 'react-hook-form'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select'
import { Field } from './field'

export interface SelectOption {
  value: string
  label: string
}

interface SelectFieldProps<T extends FieldValues> {
  control: Control<T>
  name: Path<T>
  options: SelectOption[]
  label?: string
  placeholder?: string
  required?: boolean
  description?: string
  disabled?: boolean
}

export function SelectField<T extends FieldValues>({
  control,
  name,
  options,
  label,
  placeholder = 'Selecione…',
  required,
  description,
  disabled,
}: SelectFieldProps<T>) {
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
          <Select
            value={typeof field.value === 'string' && field.value ? field.value : undefined}
            onValueChange={field.onChange}
            name={field.name}
            disabled={disabled}
          >
            <SelectTrigger
              id={name}
              ref={field.ref}
              aria-invalid={!!fieldState.error}
              aria-required={required || undefined}
              className="w-full"
            >
              <SelectValue placeholder={placeholder} />
            </SelectTrigger>
            <SelectContent>
              {options.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      )}
    />
  )
}
