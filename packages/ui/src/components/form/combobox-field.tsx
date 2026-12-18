import { chaveTexto } from '@becas/shared'
import { CheckIcon, ChevronsUpDownIcon, XIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Control, FieldValues, Path } from 'react-hook-form'
import { Controller } from 'react-hook-form'
import { useDebouncedValue } from '../../hooks/use-debounced-value'
import { cn } from '../../lib/utils'
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from '../ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover'
import { Field, inputClassName } from './field'

export interface OpcaoCombobox {
  value: string
  label: string
  /** Linha secundária, mais discreta (código, caminho, descrição). */
  descricao?: string
}

/** Atraso entre a última tecla e a busca remota. */
export const ATRASO_BUSCA_COMBOBOX_MS = 250

/**
 * Filtra pelo texto digitado: sem acento, sem diferença de caixa e com todos os termos presentes
 * no rótulo ou na linha secundária, em qualquer ordem. Texto vazio devolve tudo.
 */
export function filtrarOpcoes(opcoes: readonly OpcaoCombobox[], texto: string): OpcaoCombobox[] {
  const termos = chaveTexto(texto).split(' ').filter(Boolean)
  if (termos.length === 0) return [...opcoes]
  return opcoes.filter((opcao) => {
    const alvo = chaveTexto(`${opcao.label} ${opcao.descricao ?? ''}`)
    return termos.every((termo) => alvo.includes(termo))
  })
}

type Origem =
  | {
      /** Lista local, filtrada no cliente. */
      options: readonly OpcaoCombobox[]
      onSearch?: undefined
      selecionadaInicial?: undefined
    }
  | {
      /** Busca remota: recebe o texto (vazio na abertura) e devolve as opções. */
      onSearch: (texto: string) => Promise<OpcaoCombobox[]>
      options?: undefined
      /** Opção do valor que o formulário já tem ao montar (edição); sem ela o campo mostra o placeholder. */
      selecionadaInicial?: OpcaoCombobox
    }

export type ComboboxFieldProps<T extends FieldValues> = {
  control: Control<T>
  name: Path<T>
  label?: string
  placeholder?: string
  required?: boolean
  description?: string
  disabled?: boolean
  /** Texto quando a busca não acha nada. */
  textoVazio?: string
  /** Mostra o botão de limpar a escolha (grava texto vazio). */
  podeLimpar?: boolean
  /** Chamada depois de `field.onChange`, com a opção escolhida (ou `null` ao limpar). */
  onValueChange?: (valor: string, opcao: OpcaoCombobox | null) => void
} & Origem

interface Resultado {
  consulta: string
  opcoes: OpcaoCombobox[]
  falhou: boolean
}

interface SeletorProps {
  id: string
  valor: string
  placeholder: string
  textoVazio: string
  disabled?: boolean
  invalido: boolean
  obrigatorio?: boolean
  podeLimpar: boolean
  options?: readonly OpcaoCombobox[]
  onSearch?: (texto: string) => Promise<OpcaoCombobox[]>
  selecionadaInicial?: OpcaoCombobox
  /** Injetado pelo `Field` (erro e descrição). */
  'aria-describedby'?: string
  gatilhoRef: (elemento: HTMLButtonElement | null) => void
  onEscolher: (opcao: OpcaoCombobox) => void
  onLimpar: () => void
  onBlur: () => void
}

function Seletor({
  id,
  valor,
  placeholder,
  textoVazio,
  disabled,
  invalido,
  obrigatorio,
  podeLimpar,
  options,
  onSearch,
  selecionadaInicial,
  'aria-describedby': descritoPor,
  gatilhoRef,
  onEscolher,
  onLimpar,
  onBlur,
}: SeletorProps) {
  const [aberto, setAberto] = useState(false)
  const [texto, setTexto] = useState('')
  const [escolhida, setEscolhida] = useState<OpcaoCombobox | null>(selecionadaInicial ?? null)
  const [resultado, setResultado] = useState<Resultado | null>(null)

  const textoAtrasado = useDebouncedValue(texto, ATRASO_BUSCA_COMBOBOX_MS)
  // A função de busca costuma ser criada a cada render; a ref evita refazer a consulta por isso.
  const buscaRef = useRef(onSearch)
  useEffect(() => {
    buscaRef.current = onSearch
  })

  const remoto = onSearch !== undefined

  useEffect(() => {
    const buscar = buscaRef.current
    if (!aberto || buscar === undefined) return
    let cancelado = false
    buscar(textoAtrasado)
      .then((opcoes) => {
        if (!cancelado) setResultado({ consulta: textoAtrasado, opcoes, falhou: false })
      })
      .catch(() => {
        if (!cancelado) setResultado({ consulta: textoAtrasado, opcoes: [], falhou: true })
      })
    return () => {
      cancelado = true
    }
  }, [aberto, textoAtrasado])

  const opcoes = remoto ? (resultado?.opcoes ?? []) : filtrarOpcoes(options ?? [], texto)
  const carregando =
    aberto && remoto && (texto !== textoAtrasado || resultado?.consulta !== textoAtrasado)
  const falhou = remoto && !carregando && resultado?.falhou === true

  const atual = remoto
    ? escolhida?.value === valor
      ? escolhida
      : undefined
    : options?.find((opcao) => opcao.value === valor)
  const rotulo = valor === '' ? undefined : atual?.label

  function aoMudarAbertura(proximo: boolean) {
    setAberto(proximo)
    if (!proximo) {
      setTexto('')
      onBlur()
    }
  }

  function escolher(opcao: OpcaoCombobox) {
    setEscolhida(opcao)
    onEscolher(opcao)
    aoMudarAbertura(false)
  }

  return (
    <div className="relative">
      <Popover open={aberto} onOpenChange={aoMudarAbertura}>
        <PopoverTrigger asChild>
          <button
            type="button"
            id={id}
            ref={gatilhoRef}
            role="combobox"
            aria-expanded={aberto}
            aria-haspopup="listbox"
            aria-required={obrigatorio || undefined}
            aria-invalid={invalido}
            aria-describedby={descritoPor}
            disabled={disabled}
            className={cn(
              inputClassName,
              // Até duas linhas: no celular o fim do nome (tamanho e cor) não pode sumir.
              'flex h-auto min-h-8 items-center justify-between gap-2 py-1 text-left pointer-coarse:h-auto pointer-coarse:min-h-10',
              podeLimpar && rotulo !== undefined ? 'pr-14' : 'pr-8',
            )}
          >
            <span
              className={cn(
                'line-clamp-2 text-pretty break-words',
                rotulo === undefined && 'text-muted-foreground',
              )}
            >
              {rotulo ?? placeholder}
            </span>
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-(--radix-popover-trigger-width) min-w-56 p-0">
          <Command shouldFilter={false} label={placeholder}>
            <CommandInput
              value={texto}
              onValueChange={setTexto}
              placeholder="Buscar…"
              aria-label="Buscar"
            />
            <CommandList aria-busy={carregando}>
              {opcoes.length > 0 && (
                <CommandGroup>
                  {opcoes.map((opcao) => (
                    <CommandItem
                      key={opcao.value}
                      value={opcao.value}
                      onSelect={() => escolher(opcao)}
                    >
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate">{opcao.label}</span>
                        {opcao.descricao && (
                          <span className="truncate text-xs text-muted-foreground">
                            {opcao.descricao}
                          </span>
                        )}
                      </span>
                      {opcao.value === valor && <CheckIcon aria-hidden="true" className="size-4" />}
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
              <p
                role="status"
                className="py-6 text-center text-sm text-muted-foreground empty:hidden"
              >
                {carregando
                  ? 'Buscando…'
                  : falhou
                    ? 'Não foi possível buscar. Tente de novo.'
                    : opcoes.length === 0
                      ? textoVazio
                      : null}
              </p>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {podeLimpar && rotulo !== undefined && !disabled && (
        <button
          type="button"
          aria-label="Limpar escolha"
          onClick={() => {
            setEscolhida(null)
            onLimpar()
          }}
          className="absolute top-1/2 right-7 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <XIcon aria-hidden="true" className="size-4" />
        </button>
      )}
      <ChevronsUpDownIcon
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground"
      />
    </div>
  )
}

/**
 * Campo de escolha com busca (Popover mais Command). Com `options`, a lista é local e filtrada no
 * cliente; com `onSearch`, a busca é remota, com atraso de 250 ms e estados de carregando e de vazio.
 * O valor do formulário é o `value` da opção, ou texto vazio quando nada está escolhido.
 */
export function ComboboxField<T extends FieldValues>({
  control,
  name,
  label,
  placeholder = 'Selecione…',
  required,
  description,
  disabled,
  textoVazio = 'Nenhum resultado.',
  podeLimpar = false,
  onValueChange,
  options,
  onSearch,
  selecionadaInicial,
}: ComboboxFieldProps<T>) {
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
          <Seletor
            id={name}
            valor={typeof field.value === 'string' ? field.value : ''}
            placeholder={placeholder}
            textoVazio={textoVazio}
            disabled={disabled}
            invalido={!!fieldState.error}
            obrigatorio={required}
            podeLimpar={podeLimpar}
            options={options}
            onSearch={onSearch}
            selecionadaInicial={selecionadaInicial}
            gatilhoRef={field.ref}
            onEscolher={(opcao) => {
              field.onChange(opcao.value)
              onValueChange?.(opcao.value, opcao)
            }}
            onLimpar={() => {
              field.onChange('')
              onValueChange?.('', null)
            }}
            onBlur={field.onBlur}
          />
        </Field>
      )}
    />
  )
}
