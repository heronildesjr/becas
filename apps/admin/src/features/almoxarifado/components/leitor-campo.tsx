import { ScanBarcode } from 'lucide-react'
import { useId, useState, type Ref } from 'react'
import { Input, Label, cn } from '@becas/ui'
import { useLeitor } from '../lib/use-leitor'

interface Props {
  /** Chamado com o código já normalizado. */
  aoLer: (codigo: string) => void
  /** Para devolver o foco ao campo depois de aplicar a operação. */
  inputRef: Ref<HTMLInputElement>
  descricaoId?: string
  className?: string
}

/**
 * Campo do leitor de código de barras USB (que age como teclado) e da digitação manual. Fica fora de
 * qualquer formulário: o Enter só serve para ler. Quando perde o foco, diz como voltar a ler.
 */
export function LeitorCampo({ aoLer, inputRef, descricaoId, className }: Props) {
  const id = useId()
  const dicaId = useId()
  const [focado, setFocado] = useState(false)
  const { texto, setTexto, aoTeclar } = useLeitor(aoLer)

  return (
    <div className={cn('space-y-1.5', className)}>
      <Label htmlFor={id}>Leia ou digite o código</Label>
      <div className="relative">
        <ScanBarcode
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          id={id}
          ref={inputRef}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={aoTeclar}
          onFocus={() => setFocado(true)}
          onBlur={() => setFocado(false)}
          aria-describedby={[dicaId, descricaoId].filter(Boolean).join(' ')}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          inputMode="text"
          enterKeyHint="done"
          placeholder="Aponte o leitor e aperte Enter"
          className="h-11 pl-9 font-mono text-base"
        />
      </div>
      <p id={dicaId} className="text-xs text-muted-foreground">
        {focado
          ? 'Pronto para ler. O leitor digita o código e aperta Enter.'
          : 'Toque ou clique no campo para voltar a ler.'}
      </p>
    </div>
  )
}
