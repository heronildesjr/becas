import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import {
  Button,
  ComboboxField,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Label,
  SelectField,
  Switch,
  TextareaField,
  useDescarteProtegido,
  type SelectOption,
} from '@becas/ui'
import { locaisParaGuardar, opcoesDeLocais, useLocais } from '@/features/almoxarifado'
import { useOpcoesTipos } from '@/features/catalogo'
import { aplicarErrosDoServidor } from '@/lib/form-error'
import { mensagemDeErro } from '@/lib/http-error'
import { useAbrirContagem } from '../api/contagens.api'
import { tituloDaContagem } from '../lib/contagens'

const TODOS_OS_TIPOS = 'todos'

const formSchema = z
  .object({
    localId: z.string(),
    tipoPecaId: z.string(),
    cega: z.boolean(),
    obs: z.string().max(500, { error: 'A observação deve ter no máximo 500 caracteres' }),
  })
  .superRefine((dados, ctx) => {
    if (dados.localId === '' && dados.tipoPecaId === TODOS_OS_TIPOS) {
      ctx.addIssue({
        code: 'custom',
        message: 'Escolha um local ou um tipo de peça',
        path: ['localId'],
      })
    }
  })
type FormValues = z.infer<typeof formSchema>

const CAMPOS = ['localId', 'tipoPecaId', 'obs'] as const

function Formulario({ onFechar }: { onFechar: () => void }) {
  const navegar = useNavigate()
  const abrir = useAbrirContagem()
  const locais = useLocais()
  const tipos = useOpcoesTipos()
  const { control, handleSubmit, setError, formState } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { localId: '', tipoPecaId: TODOS_OS_TIPOS, cega: true, obs: '' },
  })
  const cancelar = useDescarteProtegido(formState.isDirty, onFechar)

  const opcoesTipo: SelectOption[] = [
    { value: TODOS_OS_TIPOS, label: 'Todos os tipos de peça' },
    ...tipos.itens.map((t) => ({ value: t.id, label: t.nome })),
  ]

  const enviar = handleSubmit(async (dados) => {
    try {
      const contagem = await abrir.mutateAsync({
        localId: dados.localId === '' ? null : dados.localId,
        tipoPecaId: dados.tipoPecaId === TODOS_OS_TIPOS ? null : dados.tipoPecaId,
        cega: dados.cega,
        obs: dados.obs.trim() === '' ? null : dados.obs,
      })
      toast.success(`${tituloDaContagem(contagem.numero)} aberta.`)
      onFechar()
      void navegar(`/estoque/inventarios/${contagem.id}`)
    } catch (e) {
      if (!aplicarErrosDoServidor<FormValues>(e, setError, [...CAMPOS])) {
        toast.error(mensagemDeErro(e, 'Não foi possível abrir a contagem.'))
      }
    }
  })

  return (
    <form onSubmit={(e) => void enviar(e)} noValidate className="space-y-4">
      <ComboboxField
        control={control}
        name="localId"
        label="Local"
        placeholder="Todo o almoxarifado"
        description="A contagem inclui tudo o que está dentro do local escolhido."
        textoVazio="Nenhum local ativo encontrado."
        options={opcoesDeLocais(locaisParaGuardar(locais.data ?? []))}
        podeLimpar
      />
      <SelectField
        control={control}
        name="tipoPecaId"
        label="Tipo de peça"
        options={opcoesTipo}
        description="Escolha um local, um tipo de peça ou os dois."
      />
      <Controller
        control={control}
        name="cega"
        render={({ field }) => (
          <div className="flex items-start justify-between gap-4 rounded-lg border p-3">
            <div className="space-y-1">
              <Label htmlFor="contagem-cega">Contagem cega</Label>
              <p id="contagem-cega-ajuda" className="text-xs text-pretty text-muted-foreground">
                Quem conta não vê quantas peças o sistema espera, para não ser influenciado. Os
                números aparecem ao encerrar.
              </p>
            </div>
            <Switch
              id="contagem-cega"
              checked={field.value}
              onCheckedChange={field.onChange}
              aria-describedby="contagem-cega-ajuda"
            />
          </div>
        )}
      />
      <TextareaField
        control={control}
        name="obs"
        label="Observação"
        placeholder="Ex.: conferência antes da formatura"
        maxLength={500}
      />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={cancelar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={formState.isSubmitting}>
          {formState.isSubmitting && <LoaderCircle className="animate-spin" aria-hidden />}
          Abrir contagem
        </Button>
      </DialogFooter>
    </form>
  )
}

interface Props {
  aberto: boolean
  onOpenChange: (aberto: boolean) => void
}

/** Nova contagem: escopo por local e/ou tipo, cega por padrão. Abrir leva à tela da contagem. */
export function NovaContagemDialog({ aberto, onOpenChange }: Props) {
  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nova contagem</DialogTitle>
          <DialogDescription>
            O sistema guarda o que espera encontrar no momento da abertura. Movimentos continuam
            liberados durante a contagem.
          </DialogDescription>
        </DialogHeader>
        {aberto && <Formulario onFechar={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}
