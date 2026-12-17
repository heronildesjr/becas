import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { useFieldArray, useWatch, type Control, type FieldErrors } from 'react-hook-form'
import {
  Button,
  Input,
  Label,
  NumberField,
  TextField,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@becas/ui'
import type { CriarGradeInput } from '@becas/shared'
import { acoesAposMover, useFocoEmLista, vizinhoDoRemovido } from '../lib/use-foco-em-lista'
import { lerRotulos } from '../lib/rotulos'

const MAXIMO_TAMANHOS = 40

interface Props {
  control: Control<CriarGradeInput>
  errors: FieldErrors<CriarGradeInput>
  /** Variantes por id de tamanho já gravado; tamanho com variantes não pode ser removido. */
  variantesPorId: Readonly<Record<string, number>>
}

function mensagemDaLista(errors: FieldErrors<CriarGradeInput>): string | undefined {
  const lista = errors.tamanhos
  return lista?.root?.message ?? lista?.message
}

export function TamanhosEditor({ control, errors, variantesPorId }: Props) {
  const { fields, append, remove, move } = useFieldArray({ control, name: 'tamanhos' })
  const tamanhos = useWatch({ control, name: 'tamanhos' })
  const [texto, setTexto] = useState('')
  const [aviso, setAviso] = useState<string | null>(null)
  const [anuncio, setAnuncio] = useState('')
  const { lista, focar } = useFocoEmLista()
  const erroLista = mensagemDaLista(errors)

  function adicionar() {
    const { novos, repetidos } = lerRotulos(
      texto,
      tamanhos.map((t) => t.rotulo),
    )
    const cabem = novos.slice(0, Math.max(0, MAXIMO_TAMANHOS - fields.length))
    if (cabem.length > 0) {
      append(
        cabem.map((rotulo) => ({ rotulo, medidaMin: null, medidaMax: null })),
        { shouldFocus: false },
      )
    }
    const avisos: string[] = []
    if (repetidos.length > 0) avisos.push(`Já na lista: ${repetidos.join(', ')}.`)
    if (cabem.length < novos.length) avisos.push(`No máximo ${MAXIMO_TAMANHOS} tamanhos por grade.`)
    setAviso(avisos.length > 0 ? avisos.join(' ') : null)
    setTexto('')
  }

  function mover(indice: number, acao: 'subir' | 'descer', rotulo: string) {
    const destino = acao === 'subir' ? indice - 1 : indice + 1
    const id = fields[indice]?.id
    move(indice, destino)
    setAnuncio(`${rotulo} na posição ${destino + 1} de ${fields.length}`)
    if (id) focar(id, acoesAposMover(acao))
  }

  function removerTamanho(indice: number, rotulo: string) {
    const vizinho = vizinhoDoRemovido(
      fields.map((f) => f.id),
      indice,
    )
    remove(indice)
    setAnuncio(`Tamanho ${rotulo} removido`)
    if (vizinho) focar(vizinho, ['remover', 'subir', 'descer'])
    else requestAnimationFrame(() => document.getElementById('novos-tamanhos')?.focus())
  }

  return (
    <div className="space-y-3">
      <p role="status" className="sr-only">
        {anuncio}
      </p>
      <div className="space-y-1">
        <p className="text-sm font-medium">Tamanhos</p>
        <p className="text-xs text-muted-foreground">
          Medidas são opcionais: faixa da medida do corpo que o tamanho atende, em cm (altura para
          becas, circunferência da cabeça para capelos).
        </p>
      </div>

      {erroLista && (
        <p role="alert" className="text-sm text-destructive">
          {erroLista}
        </p>
      )}

      {fields.length === 0 ? (
        <p className="rounded-lg border p-3 text-sm text-muted-foreground">
          Nenhum tamanho. Adicione abaixo, na ordem em que devem aparecer.
        </p>
      ) : (
        <ul ref={lista} className="space-y-2">
          {fields.map((field, i) => {
            const atual = tamanhos[i]
            const rotulo = atual?.rotulo.trim() || `${i + 1}`
            const variantes = atual?.id ? (variantesPorId[atual.id] ?? 0) : 0
            const bloqueado = variantes > 0
            return (
              <li
                key={field.id}
                className="flex flex-col gap-2 rounded-lg border p-2 sm:flex-row sm:items-start sm:gap-3 sm:p-3"
              >
                <div className="grid flex-1 grid-cols-3 gap-2 sm:gap-3">
                  <TextField
                    control={control}
                    name={`tamanhos.${i}.rotulo`}
                    label="Rótulo"
                    required
                  />
                  <NumberField
                    control={control}
                    name={`tamanhos.${i}.medidaMin`}
                    label="Mín. (cm)"
                    min={1}
                    max={300}
                  />
                  <NumberField
                    control={control}
                    name={`tamanhos.${i}.medidaMax`}
                    label="Máx. (cm)"
                    min={1}
                    max={300}
                  />
                </div>
                <div className="flex items-center justify-end gap-0.5 sm:pt-6">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8 pointer-coarse:size-10"
                    aria-label={`Mover o tamanho ${rotulo} para cima`}
                    disabled={i === 0}
                    data-item-id={field.id}
                    data-acao="subir"
                    onClick={() => mover(i, 'subir', rotulo)}
                  >
                    <ArrowUp aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8 pointer-coarse:size-10"
                    aria-label={`Mover o tamanho ${rotulo} para baixo`}
                    disabled={i === fields.length - 1}
                    data-item-id={field.id}
                    data-acao="descer"
                    onClick={() => mover(i, 'descer', rotulo)}
                  >
                    <ArrowDown aria-hidden />
                  </Button>
                  {bloqueado ? (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span tabIndex={0} className="inline-flex rounded-md outline-none">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8 pointer-coarse:size-10"
                            aria-label={`Remover o tamanho ${rotulo} (tem ${variantes} ${variantes === 1 ? 'variante' : 'variantes'})`}
                            disabled
                          >
                            <X aria-hidden />
                          </Button>
                        </span>
                      </TooltipTrigger>
                      <TooltipContent>
                        Tem {variantes} {variantes === 1 ? 'variante' : 'variantes'}
                      </TooltipContent>
                    </Tooltip>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 text-destructive hover:bg-destructive/12 hover:text-destructive pointer-coarse:size-10"
                      aria-label={`Remover o tamanho ${rotulo}`}
                      data-item-id={field.id}
                      data-acao="remover"
                      onClick={() => removerTamanho(i, rotulo)}
                    >
                      <X aria-hidden />
                    </Button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <div className="space-y-2 rounded-lg border border-dashed p-3">
        <Label htmlFor="novos-tamanhos">Adicionar tamanhos</Label>
        <div className="flex gap-2">
          <Input
            id="novos-tamanhos"
            value={texto}
            placeholder="PP, P, M"
            autoComplete="off"
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                adicionar()
              }
            }}
          />
          <Button
            type="button"
            variant="outline"
            onClick={adicionar}
            disabled={texto.trim() === ''}
          >
            <Plus aria-hidden />
            Adicionar
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Separe vários rótulos por vírgula. Eles entram no fim da lista.
        </p>
        {aviso && (
          <p role="status" className="text-xs text-muted-foreground">
            {aviso}
          </p>
        )}
      </div>
    </div>
  )
}
