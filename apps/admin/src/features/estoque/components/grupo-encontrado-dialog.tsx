import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import {
  CONDICOES,
  ROTULO_CONDICAO,
  condicaoSchema,
  qtdContadaSchema,
  type Contagem,
} from '@becas/shared'
import {
  Button,
  ComboboxField,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  NumberField,
  SelectField,
  useDescarteProtegido,
  type SelectOption,
} from '@becas/ui'
import {
  buscarVariantesDeSaldo,
  opcoesDeLocais,
  pluralizar,
  useLocais,
} from '@/features/almoxarifado'
import { ErroApi, mensagemDeErro } from '@/lib/http-error'
import { useGravarQuantidades } from '../api/contagens.api'
import { locaisDaContagem } from '../lib/contagens'

const formSchema = z.object({
  varianteId: z.string().min(1, { error: 'Escolha a peça' }),
  condicao: condicaoSchema,
  localId: z.string().min(1, { error: 'Escolha o local' }),
  qtdContada: qtdContadaSchema,
})
type FormInput = z.input<typeof formSchema>
type FormValues = z.output<typeof formSchema>

const CAMPOS = ['varianteId', 'condicao', 'localId', 'qtdContada'] as const

const OPCOES_CONDICAO: SelectOption[] = CONDICOES.map((c) => ({
  value: c,
  label: ROTULO_CONDICAO[c],
}))

function Formulario({ contagem, onFechar }: { contagem: Contagem; onFechar: () => void }) {
  const gravar = useGravarQuantidades(contagem.id)
  const locais = useLocais()
  const { control, handleSubmit, setError, formState } = useForm<FormInput, unknown, FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      varianteId: '',
      condicao: 'NOVA',
      localId: contagem.escopo.local?.id ?? '',
      qtdContada: 0,
    },
  })
  const cancelar = useDescarteProtegido(formState.isDirty, onFechar)
  const tipoDoEscopo = contagem.escopo.tipoPeca

  const enviar = handleSubmit(async (dados) => {
    try {
      await gravar.mutateAsync([dados])
      toast.success('Grupo encontrado adicionado à contagem.')
      onFechar()
    } catch (e) {
      let aplicou = false
      if (e instanceof ErroApi) {
        for (const detalhe of e.details) {
          const campo = CAMPOS.find((c) => detalhe.path === `itens.0.${c}`)
          if (campo) {
            setError(campo, { message: detalhe.message })
            aplicou = true
          }
        }
      }
      if (!aplicou) toast.error(mensagemDeErro(e, 'Não foi possível adicionar o grupo.'))
    }
  })

  return (
    <form onSubmit={(e) => void enviar(e)} noValidate className="space-y-4">
      <ComboboxField
        control={control}
        name="varianteId"
        label="Peça por quantidade"
        placeholder="Busque por modelo, tamanho ou cor"
        textoVazio="Nenhuma peça por quantidade encontrada."
        required
        onSearch={async (texto) => {
          const saldos = await buscarVariantesDeSaldo(texto)
          return saldos
            .filter((s) => !tipoDoEscopo || s.variante.tipoPeca.id === tipoDoEscopo.id)
            .map((s) => ({
              value: s.variante.id,
              label: s.variante.rotulo,
              descricao: `${s.variante.tipoPeca.nome} · ${pluralizar(s.emEstoque, 'peça', 'peças')} em estoque`,
            }))
        }}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <SelectField
          control={control}
          name="condicao"
          label="Condição"
          options={OPCOES_CONDICAO}
          required
        />
        <NumberField control={control} name="qtdContada" label="Peças contadas" min={0} required />
      </div>
      <ComboboxField
        control={control}
        name="localId"
        label="Local"
        placeholder="Escolha o local"
        textoVazio="Nenhum local ativo neste escopo."
        options={opcoesDeLocais(locaisDaContagem(contagem.escopo, locais.data ?? []))}
        required
      />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={cancelar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={formState.isSubmitting}>
          {formState.isSubmitting && <LoaderCircle className="animate-spin" aria-hidden />}
          Adicionar
        </Button>
      </DialogFooter>
    </form>
  )
}

interface Props {
  contagem: Contagem
  aberto: boolean
  onOpenChange: (aberto: boolean) => void
}

/** Peças por quantidade que o sistema não esperava neste local e condição: entram como encontradas. */
export function GrupoEncontradoDialog({ contagem, aberto, onOpenChange }: Props) {
  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Adicionar grupo encontrado</DialogTitle>
          <DialogDescription>
            Peças por quantidade que não estavam na lista: informe a peça, a condição, o local e
            quantas contou. Se o grupo já estiver na lista, o número é substituído.
          </DialogDescription>
        </DialogHeader>
        {aberto && <Formulario contagem={contagem} onFechar={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}
