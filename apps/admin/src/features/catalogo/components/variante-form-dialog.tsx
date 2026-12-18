import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { corSchema, estoqueMinimoSchema, type Variante } from '@becas/shared'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  NumberField,
  TextField,
  useDescarteProtegido,
} from '@becas/ui'
import { aplicarErrosDoServidor } from '@/lib/form-error'
import { mensagemDeErro } from '@/lib/http-error'
import { useAtualizarVariante } from '../api/variantes.api'

const editarSchema = z.object({ cor: corSchema, estoqueMinimo: estoqueMinimoSchema })
type EditarValues = z.infer<typeof editarSchema>

/** Texto de ajuda do estoque mínimo: vazio é "sem alerta" (D-099). */
export const AJUDA_ESTOQUE_MINIMO =
  'Peças aptas para locação que o acervo deve ter. Abaixo disso, a variante aparece nos alertas. Vazio: sem alerta.'

function Formulario({ variante, onFechar }: { variante: Variante; onFechar: () => void }) {
  const atualizar = useAtualizarVariante()
  const { control, handleSubmit, setError, formState } = useForm<EditarValues>({
    resolver: zodResolver(editarSchema),
    defaultValues: { cor: variante.cor, estoqueMinimo: variante.estoqueMinimo },
  })
  const cancelar = useDescarteProtegido(formState.isDirty, onFechar)

  const enviar = handleSubmit(async (dados) => {
    try {
      await atualizar.mutateAsync({ id: variante.id, dados })
      toast.success('Variante atualizada.')
      onFechar()
    } catch (e) {
      if (!aplicarErrosDoServidor<EditarValues>(e, setError, ['cor', 'estoqueMinimo'])) {
        toast.error(mensagemDeErro(e, 'Não foi possível salvar a variante.'))
      }
    }
  })

  return (
    <form onSubmit={(e) => void enviar(e)} noValidate className="space-y-4">
      <dl className="grid grid-cols-2 gap-3 rounded-lg bg-muted/50 p-3 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">Modelo</dt>
          <dd className="font-medium">{variante.modelo.nome}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Tamanho</dt>
          <dd className="font-medium">{variante.tamanho.rotulo}</dd>
        </div>
      </dl>
      <TextField
        control={control}
        name="cor"
        label="Cor"
        autoComplete="off"
        description="Modelo e tamanho definem a variante e não mudam."
        required
      />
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
  /** A variante a editar. Mantida ao fechar, para a animação de saída. */
  variante: Variante | null
  onOpenChange: (aberto: boolean) => void
}

export function VarianteFormDialog({ aberto, variante, onOpenChange }: Props) {
  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar variante</DialogTitle>
          <DialogDescription>
            {variante ? `${variante.modelo.nome} · ${variante.tamanho.rotulo}` : 'Variante'}
          </DialogDescription>
        </DialogHeader>
        {variante && (
          <Formulario key={variante.id} variante={variante} onFechar={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  )
}
