import { centavosDeTexto, formatarCentavos } from '@becas/shared'
import { useState } from 'react'
import type { Control, FieldValues, Path } from 'react-hook-form'
import { Controller } from 'react-hook-form'
import { Input } from '../ui/input'
import { Field } from './field'

/** "8550" vira "85,50": o valor sem o prefixo, que o campo mostra à parte. */
export function textoDeCentavos(valor: number | null | undefined): string {
  if (typeof valor !== 'number' || Number.isNaN(valor)) return ''
  return formatarCentavos(valor).replace(/^R\$\s*/, '')
}

interface CampoDinheiroProps {
  id: string
  name: string
  valor: unknown
  placeholder?: string
  disabled?: boolean
  invalido: boolean
  obrigatorio?: boolean
  /** Injetado pelo `Field` (erro e descrição). */
  'aria-describedby'?: string
  inputRef: (elemento: HTMLInputElement | null) => void
  onValor: (valor: number | null) => void
  onBlur: () => void
}

function CampoDinheiro({
  id,
  name,
  valor,
  placeholder,
  disabled,
  invalido,
  obrigatorio,
  'aria-describedby': descritoPor,
  inputRef,
  onValor,
  onBlur,
}: CampoDinheiroProps) {
  // `null` quando o campo não está sendo editado: aí o texto vem do valor, já formatado.
  const [digitado, setDigitado] = useState<string | null>(null)
  const numero = typeof valor === 'number' ? valor : null
  const texto = digitado ?? textoDeCentavos(numero)

  function aoDigitar(novo: string) {
    setDigitado(novo)
    const centavos = centavosDeTexto(novo)
    // Texto que não é valor vira NaN: o schema do formulário recusa e o erro aparece no campo.
    onValor(centavos === undefined ? Number.NaN : centavos)
  }

  function aoSair() {
    // Valor válido volta a aparecer formatado; texto inválido fica para a pessoa corrigir.
    if (digitado !== null && centavosDeTexto(digitado) !== undefined) setDigitado(null)
    onBlur()
  }

  return (
    <div className="relative">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm text-muted-foreground"
      >
        R$
      </span>
      <Input
        id={id}
        ref={inputRef}
        name={name}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder={placeholder ?? '0,00'}
        disabled={disabled}
        className="pl-9"
        aria-required={obrigatorio || undefined}
        aria-invalid={invalido}
        aria-describedby={descritoPor}
        value={texto}
        onFocus={() => setDigitado(textoDeCentavos(numero))}
        onChange={(e) => aoDigitar(e.target.value)}
        onBlur={aoSair}
      />
    </div>
  )
}

interface MoneyFieldProps<T extends FieldValues> {
  control: Control<T>
  name: Path<T>
  label?: string
  placeholder?: string
  description?: string
  required?: boolean
  disabled?: boolean
}

/**
 * Valor em reais. O formulário guarda centavos (`number`, ou `null` com o campo vazio); a pessoa
 * digita "85", "85,5" ou "1.250,00" e o campo formata ao sair. Texto que não é valor grava `NaN`
 * para o schema do formulário acusar.
 */
export function MoneyField<T extends FieldValues>({
  control,
  name,
  label,
  placeholder,
  description,
  required,
  disabled,
}: MoneyFieldProps<T>) {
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
          <CampoDinheiro
            id={name}
            name={field.name}
            valor={field.value}
            placeholder={placeholder}
            disabled={disabled}
            invalido={!!fieldState.error}
            obrigatorio={required}
            inputRef={field.ref}
            onValor={field.onChange}
            onBlur={field.onBlur}
          />
        </Field>
      )}
    />
  )
}
