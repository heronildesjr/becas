import { Controller, type Control } from 'react-hook-form'
import { ROTULO_TIPO_LOTE, TIPOS_LOTE, type TipoLote } from '@becas/shared'
import { cn } from '@becas/ui'
import type { EntradaForm } from '../lib/entrada-passos'

const DESCRICAO: Record<TipoLote, string> = {
  COMPRA: 'Peças novas que chegaram de um fornecedor. As etiquetas são geradas pelo sistema.',
  LEGADO: 'Peças que a casa já tinha. Cada uma entra com a condição avaliada.',
}

interface Props {
  control: Control<EntradaForm>
  onTrocar: (tipo: TipoLote, anterior: TipoLote) => void
}

/** Escolha do tipo de entrada em dois cartões (grupo de opções, com setas do teclado nativas). */
export function TipoEntradaCampo({ control, onTrocar }: Props) {
  return (
    <Controller
      control={control}
      name="tipo"
      render={({ field }) => (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">
            Tipo de entrada
            <span aria-hidden="true" className="text-destructive">
              {' '}
              *
            </span>
          </legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {TIPOS_LOTE.map((tipo) => {
              const marcado = field.value === tipo
              return (
                <label
                  key={tipo}
                  className={cn(
                    'flex cursor-pointer flex-col gap-1 rounded-lg border p-3 transition-colors',
                    'has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
                    marcado ? 'border-primary bg-accent' : 'hover:bg-muted',
                  )}
                >
                  <span className="flex items-center gap-2">
                    <input
                      type="radio"
                      name={field.name}
                      value={tipo}
                      checked={marcado}
                      ref={tipo === TIPOS_LOTE[0] ? field.ref : undefined}
                      onChange={() => {
                        onTrocar(tipo, field.value)
                        field.onChange(tipo)
                      }}
                      className="size-4 accent-primary"
                    />
                    <span className="text-sm font-medium">{ROTULO_TIPO_LOTE[tipo]}</span>
                  </span>
                  <span className="pl-6 text-sm text-pretty text-muted-foreground">
                    {DESCRICAO[tipo]}
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>
      )}
    />
  )
}
