import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { cancelarContagemSchema, type CancelarContagemInput, type Contagem } from '@becas/shared'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  TextareaField,
  useDescarteProtegido,
} from '@becas/ui'
import { aplicarErrosDoServidor } from '@/lib/form-error'
import { mensagemDeErro } from '@/lib/http-error'
import { useAprovarContagem, useCancelarContagem, useReabrirContagem } from '../api/contagens.api'
import { tituloDaContagem } from '../lib/contagens'
import { fraseDaAprovacao, fraseDoResultado } from '../lib/divergencias-grupos'

interface Props {
  contagem: Contagem
  aberto: boolean
  onOpenChange: (aberto: boolean) => void
  /** Para a página levar o foco ao título quando o gatilho some (F3-B-01). */
  aoFecharFoco?: (evento: Event) => void
}

/**
 * Aprovar gera os movimentos de ajuste e não se desfaz. O foco abre no "Voltar" (o padrão do
 * AlertDialog), então um Enter distraído não aprova. O botão de confirmar espera a resposta.
 */
export function AprovarContagemDialog({ contagem, aberto, onOpenChange, aoFecharFoco }: Props) {
  const aprovar = useAprovarContagem(contagem.id)
  const [erro, setErro] = useState<string | null>(null)

  async function confirmar() {
    setErro(null)
    try {
      const resultado = await aprovar.mutateAsync()
      toast.success(fraseDoResultado(resultado))
      onOpenChange(false)
    } catch (e) {
      setErro(mensagemDeErro(e, 'Não foi possível aprovar a contagem.'))
    }
  }

  return (
    <AlertDialog
      open={aberto}
      onOpenChange={(valor) => {
        if (!aprovar.isPending) onOpenChange(valor)
        if (!valor) setErro(null)
      }}
    >
      <AlertDialogContent onCloseAutoFocus={aoFecharFoco}>
        <AlertDialogHeader>
          <AlertDialogTitle>
            Aprovar a {tituloDaContagem(contagem.numero).toLowerCase()}?
          </AlertDialogTitle>
          <AlertDialogDescription>{fraseDaAprovacao(contagem.resumo)}</AlertDialogDescription>
        </AlertDialogHeader>
        <p className="text-xs text-muted-foreground">
          A classificação é refeita contra o estoque no momento da aprovação: um movimento feito
          agora pode mover um item para "Mudou durante a contagem".
        </p>
        {erro && (
          <p role="alert" className="text-sm text-destructive">
            {erro}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={aprovar.isPending}>Voltar</AlertDialogCancel>
          <Button type="button" disabled={aprovar.isPending} onClick={() => void confirmar()}>
            {aprovar.isPending && <LoaderCircle className="animate-spin" aria-hidden />}
            Aprovar e ajustar estoque
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** Reabrir volta a contagem para "Aberta": os zeros do encerramento voltam a "não contado". */
export function ReabrirContagemDialog({ contagem, aberto, onOpenChange, aoFecharFoco }: Props) {
  const reabrir = useReabrirContagem(contagem.id)

  async function confirmar() {
    try {
      await reabrir.mutateAsync()
      toast.success(`${tituloDaContagem(contagem.numero)} reaberta para recontar.`)
      onOpenChange(false)
    } catch (e) {
      toast.error(mensagemDeErro(e, 'Não foi possível reabrir a contagem.'))
    }
  }

  return (
    <AlertDialog open={aberto} onOpenChange={(v) => !reabrir.isPending && onOpenChange(v)}>
      <AlertDialogContent onCloseAutoFocus={aoFecharFoco}>
        <AlertDialogHeader>
          <AlertDialogTitle>
            Reabrir a {tituloDaContagem(contagem.numero).toLowerCase()}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            Volta a aceitar leituras e quantidades. O que foi contado continua; peças não lidas e
            grupos considerados zero ao encerrar voltam a "não contado". Use para recontar o que
            mudou durante a contagem.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={reabrir.isPending}>Voltar</AlertDialogCancel>
          <Button type="button" disabled={reabrir.isPending} onClick={() => void confirmar()}>
            {reabrir.isPending && <LoaderCircle className="animate-spin" aria-hidden />}
            Reabrir
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function FormularioCancelar({ contagem, onFechar }: { contagem: Contagem; onFechar: () => void }) {
  const cancelar = useCancelarContagem(contagem.id)
  const { control, handleSubmit, setError, formState } = useForm<CancelarContagemInput>({
    resolver: zodResolver(cancelarContagemSchema),
    defaultValues: { motivo: '' },
  })
  const voltar = useDescarteProtegido(formState.isDirty, onFechar)

  const enviar = handleSubmit(async (dados) => {
    try {
      await cancelar.mutateAsync(dados.motivo)
      toast.success(`${tituloDaContagem(contagem.numero)} cancelada. Nada mudou no estoque.`)
      onFechar()
    } catch (e) {
      if (!aplicarErrosDoServidor<CancelarContagemInput>(e, setError, ['motivo'])) {
        toast.error(mensagemDeErro(e, 'Não foi possível cancelar a contagem.'))
      }
    }
  })

  return (
    <form onSubmit={(e) => void enviar(e)} noValidate className="space-y-4">
      <TextareaField
        control={control}
        name="motivo"
        label="Motivo"
        placeholder="Ex.: aberta no local errado"
        required
      />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={voltar}>
          Voltar
        </Button>
        <Button type="submit" variant="destructive" disabled={formState.isSubmitting}>
          {formState.isSubmitting && <LoaderCircle className="animate-spin" aria-hidden />}
          Cancelar contagem
        </Button>
      </DialogFooter>
    </form>
  )
}

/** Cancelar pede motivo e não gera movimento. Não se desfaz: para contar de novo, abra outra. */
export function CancelarContagemDialog({ contagem, aberto, onOpenChange, aoFecharFoco }: Props) {
  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent onCloseAutoFocus={aoFecharFoco}>
        <DialogHeader>
          <DialogTitle>Cancelar a {tituloDaContagem(contagem.numero).toLowerCase()}?</DialogTitle>
          <DialogDescription>
            O que foi contado fica registrado, mas nada é ajustado no estoque. Não dá para desfazer.
          </DialogDescription>
        </DialogHeader>
        {aberto && <FormularioCancelar contagem={contagem} onFechar={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}
