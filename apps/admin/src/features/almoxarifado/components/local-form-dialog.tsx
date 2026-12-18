import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle } from 'lucide-react'
import { useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { ROTULO_TIPO_LOCAL, TIPOS_LOCAL, type Local } from '@becas/shared'
import {
  Button,
  ComboboxField,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  SelectField,
  TextField,
  useDescarteProtegido,
  type SelectOption,
} from '@becas/ui'
import { aplicarErrosDoServidor } from '@/lib/form-error'
import { mensagemDeErro } from '@/lib/http-error'
import { useAtualizarLocal, useCriarLocal, useLocais } from '../api/locais.api'
import { paisPossiveis } from '../lib/arvore-locais'
import {
  localFormSchema,
  paraAtualizarLocal,
  paraCriarLocal,
  tituloDoLocal,
  valoresIniciaisLocal,
  type LocalFormInput,
  type ModoLocal,
} from '../lib/local-form'
import { opcoesDeLocais } from '../lib/opcoes-locais'

const OPCOES_TIPO: SelectOption[] = TIPOS_LOCAL.map((t) => ({
  value: t,
  label: ROTULO_TIPO_LOCAL[t],
}))

export interface AlvoLocal {
  modo: ModoLocal
  /** O local editado ou movido; nulo em "novo". */
  local: Local | null
  /** Em "novo": o local dentro do qual criar (nulo é a raiz). */
  paiId: string | null
}

function Formulario({ alvo, onFechar }: { alvo: AlvoLocal; onFechar: () => void }) {
  const { modo, local } = alvo
  const { data: locais = [] } = useLocais()
  const criar = useCriarLocal()
  const atualizar = useAtualizarLocal()
  const { control, handleSubmit, setError, formState } = useForm<LocalFormInput>({
    resolver: zodResolver(localFormSchema),
    defaultValues: valoresIniciaisLocal(local, alvo.paiId),
  })
  const cancelar = useDescarteProtegido(formState.isDirty, onFechar)
  const opcoesPai = useMemo(() => opcoesDeLocais(paisPossiveis(locais, local)), [locais, local])

  const enviar = handleSubmit(async (dados) => {
    try {
      if (modo === 'novo') {
        await criar.mutateAsync(paraCriarLocal(dados))
        toast.success('Local criado.')
      } else if (local !== null) {
        const mudanca = paraAtualizarLocal(dados, local, modo)
        if (Object.keys(mudanca).length > 0) {
          await atualizar.mutateAsync({ id: local.id, dados: mudanca })
        }
        toast.success(modo === 'mover' ? 'Local movido.' : 'Local atualizado.')
      }
      onFechar()
    } catch (e) {
      if (!aplicarErrosDoServidor<LocalFormInput>(e, setError, ['nome', 'paiId'])) {
        toast.error(mensagemDeErro(e, 'Não foi possível salvar o local.'))
      }
    }
  })

  return (
    <form onSubmit={(e) => void enviar(e)} noValidate className="space-y-4">
      {modo !== 'mover' && (
        <>
          <TextField control={control} name="nome" label="Nome" autoComplete="off" required />
          <SelectField control={control} name="tipo" label="Tipo" options={OPCOES_TIPO} required />
        </>
      )}
      {modo !== 'editar' && (
        <ComboboxField
          control={control}
          name="paiId"
          label="Dentro de"
          options={opcoesPai}
          placeholder="Na raiz (sem local acima)"
          textoVazio="Nenhum local encontrado."
          podeLimpar
          description="Deixe vazio para criar na raiz. Vale até 5 níveis."
        />
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={cancelar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={formState.isSubmitting}>
          {formState.isSubmitting && <LoaderCircle className="animate-spin" aria-hidden />}
          {modo === 'novo' ? 'Criar local' : modo === 'mover' ? 'Mover' : 'Salvar'}
        </Button>
      </DialogFooter>
    </form>
  )
}

interface Props {
  aberto: boolean
  /** Mantido ao fechar, para a animação de saída. */
  alvo: AlvoLocal
  onOpenChange: (aberto: boolean) => void
}

const DESCRICAO: Record<ModoLocal, string> = {
  novo: 'Uma sala, arara, caixa ou prateleira onde as peças ficam.',
  editar: 'Troque o nome ou o tipo. O local de cima não muda aqui.',
  mover: 'Leve o local, com tudo o que está dentro dele, para dentro de outro.',
}

export function LocalFormDialog({ aberto, alvo, onOpenChange }: Props) {
  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{tituloDoLocal(alvo.modo)}</DialogTitle>
          <DialogDescription>{DESCRICAO[alvo.modo]}</DialogDescription>
        </DialogHeader>
        <Formulario
          key={`${alvo.modo}:${alvo.local?.id ?? alvo.paiId ?? 'raiz'}`}
          alvo={alvo}
          onFechar={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  )
}
