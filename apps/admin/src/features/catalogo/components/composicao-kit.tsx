import { TriangleAlert } from 'lucide-react'
import type { Composicao, LinhaComposicao } from '@becas/shared'
import { useDebouncedValue } from '@becas/ui'
import { resumoFalado } from '../lib/composicao'
import { pluralizar } from '../lib/previa'

interface Props {
  composicao: Composicao
  /** O kit tem itens, mas nenhum é obrigatório. */
  semObrigatorio: boolean
  /** Nomes de tipos ou modelos inativos usados no kit. */
  inativos: readonly string[]
}

function Linhas({ titulo, linhas }: { titulo: string; linhas: LinhaComposicao[] }) {
  if (linhas.length === 0) return null
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-medium">
        {titulo} ({linhas.length})
      </h3>
      <ul className="space-y-1.5">
        {linhas.map((linha, i) => (
          <li key={`${linha.titulo}-${i}`} className="rounded-md bg-muted/50 px-3 py-2">
            <p className="text-sm font-medium">{linha.titulo}</p>
            <p className="text-xs text-muted-foreground">{linha.detalhes.join(' · ')}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Descrição legível do kit: o que sai em cada beca completa. */
export function ComposicaoKit({ composicao, semObrigatorio, inativos }: Props) {
  const vazio = composicao.obrigatorios.length === 0 && composicao.opcionais.length === 0
  // Região viva sempre montada e com atraso: a prévia muda a cada tecla no formulário.
  const resumo = useDebouncedValue(resumoFalado(composicao, semObrigatorio, inativos), 600)
  return (
    <div className="space-y-4">
      <p role="status" className="sr-only">
        {resumo}
      </p>
      {vazio && (
        <p className="text-sm text-pretty text-muted-foreground">
          Os itens que você adicionar aparecem aqui.
        </p>
      )}
      {semObrigatorio && (
        <p className="flex items-start gap-2 text-sm text-destructive">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          Nenhum item obrigatório
        </p>
      )}
      {inativos.length > 0 && (
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            {inativos.length === 1
              ? 'Tipo de peça ou modelo inativo'
              : 'Tipos de peça ou modelos inativos'}
            : {inativos.join(', ')}
          </span>
        </p>
      )}
      <Linhas titulo="Obrigatórios" linhas={composicao.obrigatorios} />
      <Linhas titulo="Opcionais" linhas={composicao.opcionais} />
      {composicao.totalPecasObrigatorias > 0 && (
        <p className="border-t pt-3 text-sm text-pretty text-muted-foreground">
          Uma beca completa deste kit usa{' '}
          {pluralizar(composicao.totalPecasObrigatorias, 'peça obrigatória', 'peças obrigatórias')}.
        </p>
      )}
    </div>
  )
}
