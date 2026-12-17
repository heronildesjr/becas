import { X } from 'lucide-react'
import { useId, useRef, useState, type Ref } from 'react'
import { chaveTexto, normalizarEspacos } from '@becas/shared'
import { Badge, Input, Label, useDebouncedValue } from '@becas/ui'
import { useCores } from '../api/consultas.api'

const MAXIMO_CORES = 20
const MAXIMO_CARACTERES = 40

interface Props {
  id: string
  ref?: Ref<HTMLInputElement>
  value: readonly string[]
  onChange: (cores: string[]) => void
  label?: string
  error?: string
  disabled?: boolean
}

/**
 * Cores do lote: texto livre com sugestão das cores já usadas. Enter, vírgula ou sair do
 * campo adiciona; cada cor vira um chip com botão de remover. A repetição é pela chave
 * ("Azul royal" e "azul  ROYAL" são a mesma cor).
 */
export function CoresInput({ id, ref, value, onChange, label = 'Cores', error, disabled }: Props) {
  const listaId = useId()
  const ajudaId = useId()
  const erroId = useId()
  const [texto, setTexto] = useState('')
  const [aviso, setAviso] = useState<string | null>(null)
  const chips = useRef<HTMLUListElement>(null)
  const termo = useDebouncedValue(texto.trim(), 250)
  const { data: sugestoes = [] } = useCores(termo)

  function adicionar(brutas: readonly string[]) {
    const atuais = [...value]
    const vistas = new Set(atuais.map(chaveTexto))
    const avisos: string[] = []
    for (const bruta of brutas) {
      const cor = normalizarEspacos(bruta)
      if (cor === '') continue
      if (cor.length > MAXIMO_CARACTERES) {
        avisos.push(`"${cor.slice(0, 12)}..." passa de ${MAXIMO_CARACTERES} caracteres.`)
        continue
      }
      const chave = chaveTexto(cor)
      if (vistas.has(chave)) {
        avisos.push(`${cor} já está na lista.`)
        continue
      }
      if (atuais.length >= MAXIMO_CORES) {
        avisos.push(`No máximo ${MAXIMO_CORES} cores por vez.`)
        break
      }
      vistas.add(chave)
      atuais.push(cor)
    }
    onChange(atuais)
    setAviso(avisos.length > 0 ? avisos.join(' ') : null)
  }

  function remover(indice: number) {
    onChange(value.filter((_, i) => i !== indice))
    // O botão removido leva o foco junto: vai para o chip que ocupou o lugar, o anterior ou o campo.
    requestAnimationFrame(() => {
      const botoes = chips.current?.querySelectorAll<HTMLButtonElement>('button') ?? []
      const alvo = botoes[Math.min(indice, botoes.length - 1)]
      if (alvo) alvo.focus()
      else document.getElementById(id)?.focus()
    })
  }

  function aoDigitar(novo: string) {
    if (!novo.includes(',')) {
      setTexto(novo)
      return
    }
    const partes = novo.split(',')
    const resto = partes.pop() ?? ''
    adicionar(partes)
    setTexto(resto)
  }

  function confirmarTexto() {
    if (texto.trim() === '') return
    adicionar([texto])
    setTexto('')
  }

  const descritoPor = [ajudaId, error ? erroId : undefined].filter(Boolean).join(' ')

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>
        {label}
        <span aria-hidden="true" className="text-destructive">
          {' '}
          *
        </span>
      </Label>
      <Input
        id={id}
        ref={ref}
        value={texto}
        list={listaId}
        placeholder="Azul royal"
        autoComplete="off"
        disabled={disabled}
        aria-required
        aria-invalid={!!error}
        aria-describedby={descritoPor}
        onChange={(e) => aoDigitar(e.target.value)}
        onBlur={confirmarTexto}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            confirmarTexto()
          }
        }}
      />
      <datalist id={listaId}>
        {sugestoes.map((cor) => (
          <option key={cor} value={cor} />
        ))}
      </datalist>
      <p id={ajudaId} className="text-xs text-muted-foreground">
        Digite a cor e tecle Enter ou vírgula. Aparecem sugestões das cores já cadastradas.
      </p>
      {value.length > 0 && (
        <ul ref={chips} className="flex flex-wrap gap-1.5" aria-label="Cores escolhidas">
          {value.map((cor, indice) => (
            <li key={chaveTexto(cor)}>
              <Badge variant="secondary" className="h-6 gap-1 pr-1 pointer-coarse:h-8">
                {cor}
                <button
                  type="button"
                  aria-label={`Remover ${cor}`}
                  disabled={disabled}
                  onClick={() => remover(indice)}
                  className="inline-flex size-6 items-center justify-center rounded-sm pointer-coarse:size-8 outline-none hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  <X className="size-3" aria-hidden />
                </button>
              </Badge>
            </li>
          ))}
        </ul>
      )}
      {aviso && (
        <p role="status" className="text-xs text-muted-foreground">
          {aviso}
        </p>
      )}
      {error && (
        <p id={erroId} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
