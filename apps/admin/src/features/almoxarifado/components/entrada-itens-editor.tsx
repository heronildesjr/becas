import { Copy, Plus, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import {
  useFieldArray,
  useWatch,
  type Control,
  type FieldErrors,
  type UseFormSetValue,
} from 'react-hook-form'
import {
  CONDICOES,
  ROTULO_CONDICAO,
  formatarCentavos,
  type TipoLote,
  type Variante,
} from '@becas/shared'
import {
  Badge,
  Button,
  CheckboxField,
  ComboboxField,
  MoneyField,
  NumberField,
  SelectField,
  TextareaField,
  type SelectOption,
} from '@becas/ui'
import { buscarVariantes, opcaoDeVariante } from '../api/variantes-busca'
import { useLocais } from '../api/locais.api'
import {
  aceitaCodigos,
  contagemDeCodigos,
  duplicarItem,
  itemVazio,
  maximoDeQtd,
  resumirEntrada,
  type EntradaForm,
} from '../lib/entrada-passos'
import { locaisParaGuardar, opcoesDeLocais } from '../lib/opcoes-locais'
import { ROTULO_CONTROLE, pluralizar } from '../lib/rotulos'
import { useFocoEmLista, vizinhoDoRemovido } from '@/features/catalogo/lib/use-foco-em-lista'

const OPCOES_CONDICAO: SelectOption[] = CONDICOES.map((c) => ({
  value: c,
  label: ROTULO_CONDICAO[c],
}))

interface Props {
  control: Control<EntradaForm>
  errors: FieldErrors<EntradaForm>
  setValue: UseFormSetValue<EntradaForm>
  tipo: TipoLote
}

function mensagemDaLista(errors: FieldErrors<EntradaForm>): string | undefined {
  const lista = errors.itens
  return lista?.root?.message ?? lista?.message
}

/** Lista de peças da entrada: cada item é uma variante com condição, local, quantidade e custo. */
export function EntradaItensEditor({ control, errors, setValue, tipo }: Props) {
  const { fields, append, insert, remove } = useFieldArray({ control, name: 'itens' })
  const itens = useWatch({ control, name: 'itens' })
  const { data: locais = [] } = useLocais()
  const opcoesLocal = useMemo(() => opcoesDeLocais(locaisParaGuardar(locais)), [locais])
  const variantes = useRef(new Map<string, Variante>())
  const botaoAdicionar = useRef<HTMLButtonElement>(null)
  const [anuncio, setAnuncio] = useState('')
  const { lista, focar } = useFocoEmLista()
  const erroLista = mensagemDaLista(errors)
  const resumo = resumirEntrada(itens)

  async function buscar(texto: string) {
    const achadas = await buscarVariantes(texto)
    for (const v of achadas) variantes.current.set(v.id, v)
    return achadas.map(opcaoDeVariante)
  }

  function escolherVariante(indice: number, id: string, rotulo: string) {
    const variante = variantes.current.get(id)
    const rastreio = variante?.tipoPeca.rastreio ?? ''
    setValue(`itens.${indice}.rastreio`, rastreio, { shouldValidate: true })
    setValue(`itens.${indice}.varianteRotulo`, rotulo)
    if (!aceitaCodigos(tipo, rastreio)) {
      setValue(`itens.${indice}.usaCodigos`, false)
      setValue(`itens.${indice}.codigosTexto`, '')
    }
  }

  function duplicar(indice: number) {
    const original = itens[indice]
    if (!original) return
    insert(indice + 1, duplicarItem(original))
    setAnuncio(
      `Peça ${indice + 1} duplicada. A cópia é a peça ${indice + 2} de ${fields.length + 1}.`,
    )
    requestAnimationFrame(() => document.getElementById(`itens.${indice + 1}.qtd`)?.focus())
  }

  function remover(indice: number) {
    const ids = fields.map((f) => f.id)
    const vizinho = vizinhoDoRemovido(ids, indice)
    remove(indice)
    setAnuncio(`Peça ${indice + 1} removida. Restam ${fields.length - 1}.`)
    // O botão Remover do último item que sobra fica desabilitado: nesse caso o foco vai a "Adicionar peça".
    if (vizinho && fields.length > 2) focar(vizinho, ['remover'])
    else requestAnimationFrame(() => botaoAdicionar.current?.focus())
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-base font-semibold">Peças do lote</h2>
        <p className="text-sm text-pretty text-muted-foreground">
          {tipo === 'COMPRA'
            ? 'Escolha a variante, o local onde ela fica e quantas chegaram.'
            : 'Escolha a variante, a condição avaliada, o local e quantas peças a casa já tinha.'}
        </p>
      </div>
      <p role="status" className="sr-only">
        {anuncio}
      </p>
      {erroLista && (
        <p role="alert" className="text-sm text-destructive">
          {erroLista}
        </p>
      )}

      <ul ref={lista} className="space-y-3">
        {fields.map((field, i) => {
          const atual = itens[i]
          const rastreio = atual?.rastreio ?? ''
          const comCodigos = aceitaCodigos(tipo, rastreio)
          const contagem = atual ? contagemDeCodigos(atual) : { informados: 0, esperados: 0 }
          const nome = atual?.varianteRotulo ? atual.varianteRotulo : 'sem variante'
          return (
            <li key={field.id} className="space-y-3 rounded-lg border bg-card p-3 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold">Peça {i + 1}</h3>
                  {rastreio !== '' && <Badge variant="outline">{ROTULO_CONTROLE[rastreio]}</Badge>}
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    data-item-id={field.id}
                    data-acao="duplicar"
                    onClick={() => duplicar(i)}
                    aria-label={`Duplicar a peça ${i + 1}: ${nome}`}
                  >
                    <Copy aria-hidden />
                    Duplicar
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    data-item-id={field.id}
                    data-acao="remover"
                    disabled={fields.length === 1}
                    onClick={() => remover(i)}
                    aria-label={`Remover a peça ${i + 1}: ${nome}`}
                  >
                    <X aria-hidden />
                  </Button>
                </div>
              </div>

              <ComboboxField
                control={control}
                name={`itens.${i}.varianteId`}
                label="Variante"
                required
                placeholder="Buscar por modelo, tamanho ou cor"
                textoVazio="Nenhuma variante ativa encontrada."
                onSearch={buscar}
                selecionadaInicial={
                  field.varianteId
                    ? { value: field.varianteId, label: field.varianteRotulo }
                    : undefined
                }
                onValueChange={(valor, opcao) => escolherVariante(i, valor, opcao?.label ?? '')}
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <SelectField
                  control={control}
                  name={`itens.${i}.condicao`}
                  label="Condição"
                  required
                  options={OPCOES_CONDICAO}
                  description={tipo === 'LEGADO' ? 'Avalie a peça: não há padrão.' : undefined}
                />
                <ComboboxField
                  control={control}
                  name={`itens.${i}.localId`}
                  label="Local"
                  required
                  options={opcoesLocal}
                  placeholder="Escolha onde fica"
                  textoVazio="Nenhum local ativo encontrado."
                />
                <NumberField
                  control={control}
                  name={`itens.${i}.qtd`}
                  label="Quantidade"
                  required
                  min={1}
                  max={maximoDeQtd(rastreio)}
                  sufixo={rastreio === 'UNITARIO' ? 'unidades' : 'peças'}
                />
                <MoneyField
                  control={control}
                  name={`itens.${i}.custoUnit`}
                  label="Custo unitário"
                  description="Opcional."
                />
              </div>

              {comCodigos && (
                <div className="space-y-2">
                  <CheckboxField
                    control={control}
                    name={`itens.${i}.usaCodigos`}
                    label="As peças já têm etiqueta"
                    description="Informe o código que já está colado em cada peça. Sem isso, o sistema gera os códigos."
                  />
                  {atual?.usaCodigos && (
                    <>
                      <TextareaField
                        control={control}
                        name={`itens.${i}.codigosTexto`}
                        label="Códigos das etiquetas"
                        rows={4}
                        description="Um código por linha. Dá para ler com o leitor, que termina cada leitura com Enter."
                      />
                      <p role="status" className="text-xs text-muted-foreground">
                        {contagem.informados} de {contagem.esperados}{' '}
                        {contagem.esperados === 1 ? 'código' : 'códigos'}
                      </p>
                    </>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          ref={botaoAdicionar}
          type="button"
          variant="outline"
          disabled={fields.length >= 100}
          onClick={() => {
            append(itemVazio(tipo))
            setAnuncio(`Peça ${fields.length + 1} adicionada.`)
            requestAnimationFrame(() =>
              document.getElementById(`itens.${fields.length}.varianteId`)?.focus(),
            )
          }}
        >
          <Plus aria-hidden />
          Adicionar peça
        </Button>
        <p role="status" className="text-sm font-medium">
          {pluralizar(resumo.itens, 'item', 'itens')},{' '}
          {pluralizar(resumo.unidades, 'unidade', 'unidades')}
          {resumo.pecasEmSaldo > 0 &&
            ` e ${pluralizar(resumo.pecasEmSaldo, 'peça', 'peças')} em saldo`}
          {'. '}
          Custo total: {formatarCentavos(resumo.custoTotal)}
          {resumo.custoTotal !== null &&
            resumo.itensSemCusto > 0 &&
            ` (${pluralizar(resumo.itensSemCusto, 'item sem custo', 'itens sem custo')})`}
        </p>
      </div>
    </div>
  )
}
