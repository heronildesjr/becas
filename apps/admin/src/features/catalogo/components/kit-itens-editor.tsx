import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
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
import {
  Badge,
  Button,
  CheckboxField,
  ComboboxField,
  NumberField,
  SelectField,
  filtrarOpcoes,
  type SelectOption,
} from '@becas/ui'
import { AVISO_LIMITE_OPCOES } from '../api/opcoes.api'
import { buscarCoresDoItem } from '../api/variantes.api'
import { acoesAposMover, useFocoEmLista } from '../lib/use-foco-em-lista'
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
  /** Tentativas de envio: um erro da lista, sem campo a focar, leva o foco ao alerta. */
  submitCount: number
}

function mensagemDaLista(errors: FieldErrors<KitFormInput>): string | undefined {
  const lista = errors.itens
  return lista?.root?.message ?? lista?.message
}

export function KitItensEditor({
  control,
  errors,
  setValue,
  tipos,
  modelos,
  truncado,
  submitCount,
}: Props) {
  const { fields, append, remove, move } = useFieldArray({ control, name: 'itens' })
  const itens = useWatch({ control, name: 'itens' })
  const botaoAdicionar = useRef<HTMLButtonElement>(null)
  const erroLista = mensagemDaLista(errors)
  const alerta = useRef<HTMLParagraphElement>(null)
  const ultimoEnvio = useRef(0)
  const [anuncio, setAnuncio] = useState('')
  const { lista, focar } = useFocoEmLista()
  const itensComErro = Object.keys(errors.itens ?? {}).filter((k) => /^\d+$/.test(k)).length

  // Envio recusado só por erro da lista: não há campo para o foco ir, então vai ao alerta.
  useEffect(() => {
    if (submitCount === ultimoEnvio.current) return
    ultimoEnvio.current = submitCount
    if (erroLista && itensComErro === 0) alerta.current?.focus()
  }, [submitCount, erroLista, itensComErro])

  function mover(indice: number, acao: 'subir' | 'descer', nomeItem: string) {
    const destino = acao === 'subir' ? indice - 1 : indice + 1
    const id = fields[indice]?.id
    move(indice, destino)
    setAnuncio(`${nomeItem} na posição ${destino + 1} de ${fields.length}`)
    if (id) focar(id, acoesAposMover(acao))
  }

  function removerItem(indice: number) {
    remove(indice)
    // O botão removido leva o foco junto: devolve para um lugar previsível.
    requestAnimationFrame(() => botaoAdicionar.current?.focus())
  }

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <h2 className="text-base font-semibold">Composição</h2>
        <p className="text-sm text-pretty text-muted-foreground">
          As peças que formam uma beca completa deste kit.
        </p>
      </div>
      <p role="status" className="sr-only">
        {anuncio}
      </p>

      {erroLista && (
        <p
          ref={alerta}
          id="kit-itens-erro"
          role="alert"
          tabIndex={-1}
          className="scroll-mt-20 text-sm text-destructive outline-none"
        >
          {erroLista}
        </p>
      )}
      {truncado && <p className="text-xs text-muted-foreground">{AVISO_LIMITE_OPCOES}</p>}

      {fields.length === 0 ? (
        <p className="text-sm text-pretty text-muted-foreground">
          Nenhum item. Adicione as peças que formam a beca completa.
        </p>
      ) : (
        <ul ref={lista} className="space-y-3">
          {fields.map((field, i) => {
            const atual = itens[i]
            const tipoId = atual?.tipoPecaId ?? ''
            const tipo = tipos.find((t) => t.id === tipoId)
            const nomeItem = tipo?.nome ?? 'sem tipo'
            const nomeCompleto = `Item ${i + 1}: ${nomeItem}`

            const opcoesTipo: SelectOption[] = tipos
              .filter((t) => t.ativo || t.id === tipoId)
              .map((t) => ({
                value: t.id,
                label: t.ativo ? t.nome : `${t.nome} (inativo)`,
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
              <li key={field.id} className="space-y-3 rounded-lg border p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                    <h3 className="min-w-0 text-sm font-medium">{nomeCompleto}</h3>
                    <Badge variant="outline">
                      {atual?.obrigatorio ? 'Obrigatório' : 'Opcional'}
                    </Badge>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 pointer-coarse:size-10"
                      aria-label={`Mover o item ${i + 1}: ${nomeItem} para cima`}
                      disabled={i === 0}
                      data-item-id={field.id}
                      data-acao="subir"
                      onClick={() => mover(i, 'subir', nomeItem)}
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
                      data-item-id={field.id}
                      data-acao="descer"
                      onClick={() => mover(i, 'descer', nomeItem)}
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
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                      setValue(`itens.${i}.corFixa`, '')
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
                    name={`itens.${i}.condicaoMin`}
                    label="Condição mínima"
                    options={opcoesCondicao}
                    disabled={tipoId === ''}
                  />
                  <SelectField
                    control={control}
                    name={`itens.${i}.regraCor`}
                    label="Cor"
                    options={OPCOES_COR}
                    description={regra ? DESCRICAO_REGRA_COR[regra] : undefined}
                    required
                    onValueChange={(valor) => {
                      if (valor !== 'FIXA') setValue(`itens.${i}.corFixa`, '')
                    }}
                  />
                  {regra === 'FIXA' && (
                    <ComboboxField
                      key={`${tipoId}|${atual?.modeloId ?? ''}`}
                      control={control}
                      name={`itens.${i}.corFixa`}
                      label="Cor fixa"
                      placeholder="Escolha a cor (vazio aceita qualquer)"
                      description={
                        tipoId === ''
                          ? 'Escolha o tipo de peça para ver as cores.'
                          : atual?.corFixa
                            ? 'A lista traz as cores já cadastradas nas variantes deste item.'
                            : 'Sem cor escolhida, o painel conta peças de qualquer cor como desta beca. Escolha a cor que o kit usa.'
                      }
                      textoVazio="Nenhuma variante deste item tem essa cor."
                      disabled={tipoId === ''}
                      podeLimpar
                      selecionadaInicial={
                        atual?.corFixa ? { value: atual.corFixa, label: atual.corFixa } : undefined
                      }
                      onSearch={async (texto) => {
                        const modeloId =
                          atual?.modeloId && atual.modeloId !== QUALQUER_MODELO
                            ? atual.modeloId
                            : null
                        const cores = await buscarCoresDoItem(tipoId, modeloId)
                        return filtrarOpcoes(
                          cores.map((cor) => ({ value: cor, label: cor })),
                          texto,
                        )
                      }}
                    />
                  )}
                  {/* linha própria no fim do item: não pula de coluna com a cor fixa (F3-CATALOGO-02) */}
                  <div className="sm:col-span-2">
                    <CheckboxField
                      control={control}
                      name={`itens.${i}.obrigatorio`}
                      label="Obrigatório"
                      description="Sem ele, a beca completa não fecha."
                    />
                  </div>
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
