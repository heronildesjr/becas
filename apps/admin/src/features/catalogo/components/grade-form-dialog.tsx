import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { criarGradeSchema, type CriarGradeInput, type Grade } from '@becas/shared'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  TextField,
  useDescarteProtegido,
} from '@becas/ui'
import { aplicarErrosDoServidor } from '@/lib/form-error'
import { mensagemDeErro } from '@/lib/http-error'
import { useAtualizarGrade, useCriarGrade } from '../api/grades.api'
import { tamanhoIdNaLista } from '../lib/erros-grade'
import { TamanhosEditor } from './tamanhos-editor'

const SEM_VARIANTES: Readonly<Record<string, number>> = {}

function valoresIniciais(grade: Grade | null): CriarGradeInput {
  if (!grade) return { nome: '', tamanhos: [] }
  return {
    nome: grade.nome,
    tamanhos: grade.tamanhos.map((t) => ({
      id: t.id,
      rotulo: t.rotulo,
      medidaMin: t.medidaMin,
      medidaMax: t.medidaMax,
    })),
  }
}

function Formulario({ grade, onFechar }: { grade: Grade | null; onFechar: () => void }) {
  const criar = useCriarGrade()
  const atualizar = useAtualizarGrade()
  const { control, handleSubmit, setError, formState } = useForm<CriarGradeInput>({
    resolver: zodResolver(criarGradeSchema),
    defaultValues: valoresIniciais(grade),
  })
  const cancelar = useDescarteProtegido(formState.isDirty, onFechar)
  const variantesPorId = grade
    ? Object.fromEntries(grade.tamanhos.map((t) => [t.id, t.totalVariantes]))
    : SEM_VARIANTES

  const enviar = handleSubmit(async (dados) => {
    try {
      if (grade) {
        await atualizar.mutateAsync({ id: grade.id, dados })
        toast.success('Grade atualizada.')
      } else {
        await criar.mutateAsync(dados)
        toast.success('Grade criada.')
      }
      onFechar()
    } catch (e) {
      if (
        !aplicarErrosDoServidor<CriarGradeInput>(
          tamanhoIdNaLista(e),
          setError,
          ['nome'],
          ['tamanhos'],
        )
      ) {
        const padrao = grade
          ? 'Não foi possível salvar a grade.'
          : 'Não foi possível criar a grade.'
        toast.error(mensagemDeErro(e, padrao))
      }
    }
  })

  return (
    <form onSubmit={(e) => void enviar(e)} noValidate className="space-y-4">
      <TextField control={control} name="nome" label="Nome" autoComplete="off" required />
      <TamanhosEditor control={control} errors={formState.errors} variantesPorId={variantesPorId} />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={cancelar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={formState.isSubmitting}>
          {formState.isSubmitting && <LoaderCircle className="animate-spin" aria-hidden />}
          {grade ? 'Salvar' : 'Criar grade'}
        </Button>
      </DialogFooter>
    </form>
  )
}

interface Props {
  aberto: boolean
  /** `'criar'` ou a grade a editar. Mantido ao fechar, para a animação de saída. */
  alvo: 'criar' | Grade
  onOpenChange: (aberto: boolean) => void
}

export function GradeFormDialog({ aberto, alvo, onOpenChange }: Props) {
  const editando = alvo === 'criar' ? null : alvo
  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{editando ? 'Editar grade' : 'Nova grade'}</DialogTitle>
          <DialogDescription>
            {editando
              ? `Tamanhos de ${editando.nome}. Tamanhos com variantes não podem ser removidos.`
              : 'Uma escala de tamanhos que os tipos de peça usam. Peça sem tamanho usa uma grade de tamanho único.'}
          </DialogDescription>
        </DialogHeader>
        <Formulario
          key={editando?.id ?? 'novo'}
          grade={editando}
          onFechar={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  )
}
