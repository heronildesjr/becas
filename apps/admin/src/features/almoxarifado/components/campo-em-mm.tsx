import { useId, useState } from 'react'
import { Input, Label } from '@becas/ui'
import { limitarDeslocamento } from '../lib/etiquetas-layout'

interface Props {
  rotulo: string
  valor: number
  aoMudar: (valor: number) => void
}

/** Milímetros com sinal e casa decimal: o texto digitado fica como está até sair do campo. */
export function CampoEmMm({ rotulo, valor, aoMudar }: Props) {
  const id = useId()
  const [texto, setTexto] = useState<string | null>(null)
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{rotulo}</Label>
      <div className="flex items-center gap-2">
        <Input
          id={id}
          type="number"
          inputMode="decimal"
          step={0.1}
          min={-10}
          max={10}
          className="w-28"
          value={texto ?? String(valor)}
          onChange={(e) => {
            setTexto(e.target.value)
            const n = e.target.valueAsNumber
            if (Number.isFinite(n)) aoMudar(limitarDeslocamento(n))
          }}
          onBlur={() => setTexto(null)}
        />
        <span className="text-sm text-muted-foreground">mm</span>
      </div>
    </div>
  )
}
