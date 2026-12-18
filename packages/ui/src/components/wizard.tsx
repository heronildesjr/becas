import { ArrowLeft, ArrowRight, Check, LoaderCircle } from 'lucide-react'
import { useContext, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { DescarteContext } from '../hooks/use-descarte-protegido'
import { cn } from '../lib/utils'
import { Button } from './ui/button'

/**
 * Peças comuns dos wizards de cadastro (padrão: formulário com 10 campos ou
 * mais vira wizard; menos que isso fica num modal simples).
 */

export function WizardSteps({
  steps,
  current,
}: {
  steps: { key: string; label: string }[]
  current: number
}) {
  return (
    <ol className="flex items-center gap-1" aria-label="Passos">
      {steps.map((s, i) => (
        <li
          key={s.key}
          className="flex flex-1 items-center gap-1"
          aria-current={i === current ? 'step' : undefined}
        >
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                i <= current
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground',
              )}
            >
              {i < current ? (
                <>
                  <Check className="size-3.5" aria-hidden />
                  <span className="sr-only">Concluído:</span>
                </>
              ) : (
                i + 1
              )}
            </span>
            <span
              className={cn(
                'truncate text-xs font-medium',
                i === current ? 'text-foreground' : 'text-muted-foreground',
              )}
            >
              {s.label}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div className={cn('h-px flex-1', i < current ? 'bg-primary' : 'bg-border')} />
          )}
        </li>
      ))}
    </ol>
  )
}

/** Cancelar à esquerda; Voltar e Avançar (ou o envio no último passo) à direita. */
export function WizardFooter({
  isFirst,
  isLast,
  submitting = false,
  submitLabel,
  onCancel,
  onBack,
  onNext,
  protegerDescarte = false,
  nextDisabled = false,
  nextLabel = 'Avançar',
}: {
  isFirst: boolean
  isLast: boolean
  submitting?: boolean
  submitLabel: string
  onCancel: () => void
  onBack: () => void
  onNext: () => void
  /** Cancelar passa pelo Dialog, que pergunta antes de descartar. */
  protegerDescarte?: boolean
  /** Trava o Avançar (ex.: prévia com erro). */
  nextDisabled?: boolean
  nextLabel?: string
}) {
  const descarte = useContext(DescarteContext)
  const cancelar = protegerDescarte && descarte ? descarte.fechar : onCancel
  return (
    <div className="flex items-center justify-between gap-2 border-t pt-4">
      <Button type="button" variant="ghost" onClick={cancelar}>
        Cancelar
      </Button>
      <div className="flex gap-2">
        {!isFirst && (
          <Button type="button" variant="outline" onClick={onBack}>
            <ArrowLeft className="size-4" />
            Voltar
          </Button>
        )}
        {!isLast ? (
          <Button key="avancar" type="button" onClick={onNext} disabled={nextDisabled}>
            {nextLabel}
            <ArrowRight className="size-4" />
          </Button>
        ) : (
          <Button key="enviar" type="submit" disabled={submitting}>
            {submitting && <LoaderCircle className="animate-spin" />}
            {submitLabel}
          </Button>
        )}
      </div>
    </div>
  )
}

export function ResumoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b py-1.5 last:border-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-right text-sm font-medium">{value}</dd>
    </div>
  )
}

/**
 * Props do <form> de um wizard: antes do último passo, Enter num input (ou
 * qualquer envio) vira Avançar; o envio de verdade só acontece no último.
 */
export function wizardFormProps({
  isLast,
  onNext,
  onSubmit,
}: {
  isLast: boolean
  onNext: () => void
  onSubmit: (e: FormEvent<HTMLFormElement>) => void
}) {
  return {
    noValidate: true,
    onSubmit: (e: FormEvent<HTMLFormElement>) => {
      if (!isLast) {
        e.preventDefault()
        onNext()
        return
      }
      onSubmit(e)
    },
    // Com mais de um input e sem botão de envio no passo, o navegador não faz o
    // envio implícito; o Enter é tratado aqui.
    onKeyDown: (e: KeyboardEvent<HTMLFormElement>) => {
      if (e.key !== 'Enter' || isLast) return
      if (!(e.target instanceof HTMLInputElement)) return
      e.preventDefault()
      onNext()
    },
  }
}
