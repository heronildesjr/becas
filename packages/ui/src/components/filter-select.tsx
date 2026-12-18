import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'

export interface FilterOption {
  value: string
  label: string
}

interface FilterSelectProps {
  value: string
  onChange: (value: string) => void
  options: FilterOption[]
  placeholder?: string
  /** Id do gatilho, para um `Label htmlFor` fora da toolbar. */
  id?: string
  /** Classes do gatilho; o padrão é a largura de toolbar. */
  className?: string
}

/** Select de filtro para a toolbar de listagens (não é de formulário). */
export function FilterSelect({
  value,
  onChange,
  options,
  placeholder,
  id,
  className,
}: FilterSelectProps) {
  return (
    <Select value={value} onValueChange={onChange}>
      {/* O placeholder some quando há valor: ele vira o nome acessível do campo. */}
      <SelectTrigger
        id={id}
        className={className ?? 'w-auto min-w-[9rem]'}
        aria-label={placeholder}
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
  )
}
