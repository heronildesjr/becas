import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { estoqueMinimoSchema, type VarianteDoEstoque } from '@becas/shared'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  NumberField,
  useDescarteProtegido,
} from '@becas/ui'
import { AJUDA_ESTOQUE_MINIMO, useAtualizarVariante } from '@/features/catalogo'
import { aplicarErrosDoServidor } from '@/lib/form-error'
import { mensagemDeErro } from '@/lib/http-error'

const minimoSchema = z.object({ estoqueMinimo: estoqueMinimoSchema })
type MinimoValues = z.infer<typeof minimoSchema>

export interface VarianteComMinimo {
  variante: VarianteDoEstoque
  minimo: number | null
  aptasAcervo: number
}

function Formulario({ alvo, onFechar }: { alvo: VarianteComMinimo; onFechar: () => void }) {
  const atualizar = useAtualizarVariante()
  const { control, handleSubmit, setError, formState } = useForm<MinimoValues>({
    resolver: zodResolver(minimoSchema),
    defaultValues: { estoqueMinimo: alvo.minimo },
  })
  const cancelar = useDescarteProtegido(formState.isDirty, onFechar)

  const enviar = handleSubmit(async (dados) => {
    try {
      await atualizar.mutateAsync({ id: alvo.variante.id, dados })
      toast.success(
        dados.estoqueMinimo === null
          ? 'Mínimo removido: a variante não gera mais alerta.'
          : `Mínimo de ${alvo.variante.rotulo} definido em ${dados.estoqueMinimo}.`,
      )
      onFechar()
    } catch (e) {
      if (!aplicarErrosDoServidor<MinimoValues>(e, setError, ['estoqueMinimo'])) {
        toast.error(mensagemDeErro(e, 'Não foi possível salvar o mínimo.'))
      }
    }
  })

  return (
    <form onSubmit={(e) => void enviar(e)} noValidate className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Hoje há {alvo.aptasAcervo} {alvo.aptasAcervo === 1 ? 'peça apta' : 'peças aptas'} no acervo.
      </p>
      <NumberField
        control={control}
        name="estoqueMinimo"
        label="Estoque mínimo"
        min={0}
        sufixo="peças"
        placeholder="Sem alerta"
        description={AJUDA_ESTOQUE_MINIMO}
      />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={cancelar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={formState.isSubmitting}>
          {formState.isSubmitting && <LoaderCircle className="animate-spin" aria-hidden />}
          Salvar
        </Button>
      </DialogFooter>
    </form>
  )
}

interface Props {
  aberto: boolean
  /** Mantido ao fechar, para a animação de saída. */
  alvo: VarianteComMinimo | null
  onOpenChange: (aberto: boolean) => void
  /** Para a página levar o foco a outro lugar quando a linha sai da lista (F3-B-04). */
  aoFecharFoco?: (evento: Event) => void
}

/** "Definir mínimo" da tela de alertas: só o `estoqueMinimo` da variante (D-099). */
export function DefinirMinimoDialog({ aberto, alvo, onOpenChange, aoFecharFoco }: Props) {
  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent onCloseAutoFocus={aoFecharFoco}>
        <DialogHeader>
          <DialogTitle>Definir mínimo</DialogTitle>
          <DialogDescription>{alvo ? alvo.variante.rotulo : 'Variante'}</DialogDescription>
        </DialogHeader>
        {alvo && (
          <Formulario key={alvo.variante.id} alvo={alvo} onFechar={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  )
}
