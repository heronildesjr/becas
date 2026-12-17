import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react'
import { useRef } from 'react'
import {
  useFieldArray,
  useWatch,
  type Control,
  type FieldErrors,
  type UseFormSetValue,
} from 'react-hook-form'
import {
  CONDICOES_MINIMAS,
  DESCRICAO_REGRA_COR,
  REGRAS_COR,
  ROTULO_CONDICAO,
  ROTULO_REGRA_COR,
  condicoesAPartirDe,
  type Modelo,
  type TipoPeca,
} from '@becas/shared'
import { Button, CheckboxField, NumberField, SelectField, type SelectOption } from '@becas/ui'
import { AVISO_LIMITE_OPCOES } from '../api/opcoes.api'
import { CONDICAO_PADRAO, QUALQUER_MODELO, itemVazio, type KitFormInput } from '../lib/kit-form'

const MAXIMO_ITENS = 20

const OPCOES_COR: SelectOption[] = REGRAS_COR.map((regra) => ({
  value: regra,
  label: ROTULO_REGRA_COR[regra],
}))

interface Props {
  control: Control<KitFormInput>
  errors: FieldErrors<KitFormInput>
  setValue: UseFormSetValue<KitFormInput>
  /** Todos os tipos de peça (ativos ou não), para nomes e condição mínima. */
  tipos: readonly TipoPeca[]
  /** Todos os modelos (ativos ou não). */
  modelos: readonly Modelo[]
  /** Há mais registros do que o seletor mostra. */
  truncado: boolean
}

function mensagemDaLista(errors: FieldErrors<KitFormInput>): string | undefined {
  const lista = errors.itens
  return lista?.root?.message ?? lista?.message
}

export function KitItensEditor({ control, errors, setValue, tipos, modelos, truncado }: Props) {
  const { fields, append, remove, move } = useFieldArray({ control, name: 'itens' })
  const itens = useWatch({ control, name: 'itens' })
  const botaoAdicionar = useRef<HTMLButtonElement>(null)
  const erroLista = mensagemDaLista(errors)

  function removerItem(indice: number) {
    remove(indice)
    // O botão removido leva o foco junto: devolve para um lugar previsível.
    requestAnimationFrame(() => botaoAdicionar.current?.focus())
  }

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <h2 className="text-base font-semibold">Composição</h2>
        <p className="text-sm text-muted-foreground">
          As peças que formam uma beca completa deste kit.
        </p>
      </div>

      {erroLista && (
        <p role="alert" className="text-sm text-destructive">
          {erroLista}
        </p>
      )}
      {truncado && <p className="text-xs text-muted-foreground">{AVISO_LIMITE_OPCOES}</p>}

      {fields.length === 0 ? (
        <p className="rounded-lg border p-3 text-sm text-muted-foreground">
          Nenhum item. Adicione as peças que formam a beca completa.
        </p>
      ) : (
        <ul className="space-y-3">
          {fields.map((field, i) => {
            const atual = itens[i]
            const tipoId = atual?.tipoPecaId ?? ''
            const tipo = tipos.find((t) => t.id === tipoId)
            const nomeItem = tipo?.nome ?? 'sem tipo'

            const opcoesTipo: SelectOption[] = tipos
              .filter((t) => (t.ativo && t.grade.ativo) || t.id === tipoId)
              .map((t) => ({
                value: t.id,
                label: t.ativo && t.grade.ativo ? t.nome : `${t.nome} (inativo)`,
              }))
            const opcoesModelo: SelectOption[] = [
              { value: QUALQUER_MODELO, label: 'Qualquer modelo' },
              ...modelos
                .filter(
                  (m) =>
                    m.tipoPeca.id === tipoId &&
                    ((m.ativo && m.tipoPeca.ativo) || m.id === atual?.modeloId),
                )
                .map((m) => ({
                  value: m.id,
                  label: m.ativo && m.tipoPeca.ativo ? m.nome : `${m.nome} (inativo)`,
                })),
            ]
            const minimaDoTipo = tipo?.condicaoMinLocacao
            const opcoesCondicao: SelectOption[] = [
              {
                value: CONDICAO_PADRAO,
                label: minimaDoTipo
                  ? `Padrão do tipo (${ROTULO_CONDICAO[minimaDoTipo]})`
                  : 'Padrão do tipo',
              },
              ...(minimaDoTipo
                ? condicoesAPartirDe(minimaDoTipo)
                    .filter((c) => (CONDICOES_MINIMAS as readonly string[]).includes(c))
                    .map((c) => ({ value: c, label: ROTULO_CONDICAO[c] }))
                : []),
            ]
            const regra = atual?.regraCor

            return (
              <li
                key={field.id}
                className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-start"
              >
                <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
                  <SelectField
                    control={control}
                    name={`itens.${i}.tipoPecaId`}
                    label="Tipo de peça"
                    options={opcoesTipo}
                    placeholder="Escolha o tipo de peça"
                    required
                    onValueChange={() => {
                      setValue(`itens.${i}.modeloId`, QUALQUER_MODELO)
                      setValue(`itens.${i}.condicaoMin`, CONDICAO_PADRAO)
                    }}
                  />
                  <SelectField
                    control={control}
                    name={`itens.${i}.modeloId`}
                    label="Modelo"
                    options={opcoesModelo}
                    disabled={tipoId === ''}
                  />
                  <NumberField
                    control={control}
                    name={`itens.${i}.qtd`}
                    label="Quantidade"
                    min={1}
                    max={20}
                    required
                  />
                  <SelectField
                    control={control}
                    name={`itens.${i}.regraCor`}
                    label="Cor"
                    options={OPCOES_COR}
                    description={regra ? DESCRICAO_REGRA_COR[regra] : undefined}
                    required
                  />
                  <SelectField
                    control={control}
                    name={`itens.${i}.condicaoMin`}
                    label="Condição mínima"
                    options={opcoesCondicao}
                    disabled={tipoId === ''}
                  />
                  <div className="sm:pt-6">
                    <CheckboxField
                      control={control}
                      name={`itens.${i}.obrigatorio`}
                      label="Obrigatório"
                      description="Sem ele, a beca completa não fecha."
                    />
                  </div>
                </div>
                <div className="flex items-center justify-end gap-0.5 sm:pt-6">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8 pointer-coarse:size-10"
                    aria-label={`Mover o item ${i + 1}: ${nomeItem} para cima`}
                    disabled={i === 0}
                    onClick={() => move(i, i - 1)}
                  >
                    <ArrowUp aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8 pointer-coarse:size-10"
                    aria-label={`Mover o item ${i + 1}: ${nomeItem} para baixo`}
                    disabled={i === fields.length - 1}
                    onClick={() => move(i, i + 1)}
                  >
                    <ArrowDown aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8 text-destructive hover:bg-destructive/12 hover:text-destructive pointer-coarse:size-10"
                    aria-label={`Remover item ${i + 1}: ${nomeItem}`}
                    onClick={() => removerItem(i)}
                  >
                    <X aria-hidden />
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <div className="rounded-lg border border-dashed p-3">
        <Button
          ref={botaoAdicionar}
          type="button"
          variant="outline"
          disabled={fields.length >= MAXIMO_ITENS}
          onClick={() => append(itemVazio())}
        >
          <Plus aria-hidden />
          Adicionar item
        </Button>
        {fields.length >= MAXIMO_ITENS && (
          <p className="mt-2 text-xs text-muted-foreground">
            No máximo {MAXIMO_ITENS} itens por kit.
          </p>
        )}
      </div>
    </div>
  )
}
