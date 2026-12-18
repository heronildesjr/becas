import { zodResolver } from '@hookform/resolvers/zod'
import { Download, FileUp, Upload } from 'lucide-react'
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type RefObject,
} from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import {
  COLUNAS_CSV,
  COLUNAS_OBRIGATORIAS,
  MODELO_CSV,
  ROTULO_CONDICAO,
  ROTULO_TIPO_LOTE,
  dataDoLoteSchema,
  formatarCentavos,
  hojeNoFuso,
  tipoLoteSchema,
  type ImportarLoteQuery,
  type PreviaImportacao,
} from '@becas/shared'
import {
  Button,
  ComboboxField,
  DateField,
  DetailHeader,
  DetailPage,
  ResumoRow,
  SelectField,
  TextareaField,
  WizardFooter,
  WizardSteps,
  cn,
} from '@becas/ui'
import { BloqueioDeSaida } from '@/lib/bloqueio-de-saida'
import { buscarFornecedores } from '../api/fornecedores.api'
import { useImportarLote, usePreviaDeImportacao } from '../api/lotes.api'
import { useLocais } from '../api/locais.api'
import { formatarDataCivil } from '../lib/datas'
import {
  chaveDaPrevia,
  decodificarCsv,
  interpretarFalhaDeImportacao,
  validarArquivoCsv,
  validarTextoCsv,
  type FalhaDeImportacao,
} from '../lib/ler-csv'
import { agruparErros, csvDeErros, descreverLinhas } from '../lib/previa-erros'
import { locaisParaGuardar, opcoesDeLocais } from '../lib/opcoes-locais'
import { pluralizar } from '../lib/rotulos'

const PASSOS = [
  { key: 'arquivo', label: 'Arquivo' },
  { key: 'previa', label: 'Prévia' },
  { key: 'confirmar', label: 'Confirmar' },
] as const

const formSchema = z.object({
  tipo: tipoLoteSchema,
  data: dataDoLoteSchema,
  fornecedorId: z.string(),
  localPadraoId: z.string(),
  obs: z.string().max(500, { error: 'A observação deve ter no máximo 500 caracteres' }),
})
type Form = z.infer<typeof formSchema>

interface ArquivoLido {
  nome: string
  tamanho: number
  ultimaAlteracao: number
  texto: string
  codificacao: 'utf-8' | 'windows-1252'
}

function paraParametros(v: Form, arquivoNome: string): ImportarLoteQuery {
  return {
    tipo: v.tipo,
    data: v.data,
    fornecedorId: v.tipo === 'COMPRA' && v.fornecedorId ? v.fornecedorId : undefined,
    localPadraoId: v.localPadraoId || undefined,
    obs: v.obs.trim() || undefined,
    arquivoNome: arquivoNome.slice(0, 120),
  }
}

function baixarCsv(conteudo: string, nome: string) {
  const blob = new Blob(['﻿', conteudo], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  document.body.append(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

function baixarModelo() {
  baixarCsv(MODELO_CSV, 'modelo-importacao-de-lote.csv')
}

/** Assistente de três passos: arquivo, prévia (não grava nada) e confirmação. */
export function ImportarLote() {
  const navegar = useNavigate()
  const previa = usePreviaDeImportacao()
  const importar = useImportarLote()
  const { data: locais = [] } = useLocais()
  const [inicial] = useState<Form>(() => ({
    tipo: 'LEGADO',
    data: hojeNoFuso(),
    fornecedorId: '',
    localPadraoId: '',
    obs: '',
  }))
  const [passo, setPasso] = useState(0)
  const [arquivo, setArquivo] = useState<ArquivoLido | null>(null)
  const [erroArquivo, setErroArquivo] = useState<string | null>(null)
  const [resultado, setResultado] = useState<{ chave: string; previa: PreviaImportacao } | null>(
    null,
  )
  const [falha, setFalha] = useState<FalhaDeImportacao | null>(null)
  const [destino, setDestino] = useState<string | null>(null)
  const [sobre, setSobre] = useState(false)
  const entradaArquivo = useRef<HTMLInputElement>(null)
  const entradaCorrigido = useRef<HTMLInputElement>(null)
  const titulo = useRef<HTMLHeadingElement>(null)
  const jaMontou = useRef(false)

  const { control, handleSubmit, getValues, setValue, formState } = useForm<Form>({
    resolver: zodResolver(formSchema),
    defaultValues: inicial,
  })
  const tipo = useWatch({ control, name: 'tipo' })

  useEffect(() => {
    if (destino) void navegar(destino, { replace: true, state: { gravado: true } })
  }, [destino, navegar])

  useEffect(() => {
    if (!jaMontou.current) {
      jaMontou.current = true
      return
    }
    titulo.current?.focus()
  }, [passo])

  /** Valida e lê o arquivo; devolve nulo (e diz por quê) quando não serve. */
  async function lerArquivo(escolhido: File): Promise<ArquivoLido | null> {
    const problema = validarArquivoCsv(escolhido)
    if (problema !== null) {
      setErroArquivo(problema)
      return null
    }
    const lido = decodificarCsv(new Uint8Array(await escolhido.arrayBuffer()))
    const excesso = validarTextoCsv(lido.texto)
    if (excesso !== null) {
      setErroArquivo(excesso)
      return null
    }
    setErroArquivo(null)
    return {
      nome: escolhido.name,
      tamanho: escolhido.size,
      ultimaAlteracao: escolhido.lastModified,
      texto: lido.texto,
      codificacao: lido.codificacao,
    }
  }

  async function receberArquivo(escolhido: File | undefined) {
    if (escolhido === undefined) return
    setArquivo(await lerArquivo(escolhido))
  }

  function aoEscolher(e: ChangeEvent<HTMLInputElement>) {
    const escolhido = e.target.files?.[0]
    e.target.value = ''
    void receberArquivo(escolhido)
  }

  function aoSoltar(e: DragEvent<HTMLDivElement>) {
    e.preventDefault()
    setSobre(false)
    void receberArquivo(e.dataTransfer.files[0])
  }

  async function rodarPrevia(alvo: ArquivoLido, valores: Form) {
    const parametros = paraParametros(valores, alvo.nome)
    const chave = chaveDaPrevia(parametros, alvo)
    setFalha(null)
    if (resultado?.chave === chave) {
      setPasso(1)
      return
    }
    try {
      const nova = await previa.mutateAsync({ texto: alvo.texto, parametros })
      setResultado({ chave, previa: nova })
      setPasso(1)
    } catch (e) {
      setResultado(null)
      setFalha(interpretarFalhaDeImportacao(e))
    }
  }

  const gerarPrevia = handleSubmit(async (valores) => {
    if (arquivo === null) {
      setErroArquivo('Escolha o arquivo CSV.')
      return
    }
    await rodarPrevia(arquivo, valores)
  })

  /** Passo da prévia: troca o arquivo e refaz a prévia sem sair do passo. */
  async function reenviar(e: ChangeEvent<HTMLInputElement>) {
    const escolhido = e.target.files?.[0]
    e.target.value = ''
    if (escolhido === undefined) return
    const novo = await lerArquivo(escolhido)
    if (novo === null) return
    setArquivo(novo)
    await rodarPrevia(novo, getValues())
  }

  async function confirmar() {
    if (arquivo === null || resultado === null) return
    const parametros = paraParametros(getValues(), arquivo.nome)
    if (chaveDaPrevia(parametros, arquivo) !== resultado.chave) {
      setPasso(0)
      return
    }
    setFalha(null)
    try {
      const lote = await importar.mutateAsync({ texto: arquivo.texto, parametros })
      toast.success(`Lote ${lote.numero} importado.`)
      setDestino(`/almoxarifado/entradas/${lote.id}`)
    } catch (e) {
      setFalha(interpretarFalhaDeImportacao(e))
    }
  }

  const p = resultado?.previa ?? null
  const bloqueada =
    p === null || p.invalidas > 0 || p.problemasGerais.length > 0 || p.jaImportado !== null
  const pecas = p === null ? 0 : p.resumo.unidades + p.resumo.pecasEmSaldo
  const ultimo = passo === PASSOS.length - 1
  const opcoesLocal = opcoesDeLocais(locaisParaGuardar(locais))

  return (
    <DetailPage>
      <BloqueioDeSaida ativo={(formState.isDirty || arquivo !== null) && destino === null} />
      <DetailHeader backTo="/almoxarifado/entradas" backLabel="Entradas" title="Importar CSV" />
      <WizardSteps steps={[...PASSOS]} current={passo} />

      <form
        noValidate
        className="space-y-4"
        onKeyDown={(e) => {
          // Enter dentro da busca de um combobox escolhe a opção: nunca envia o passo.
          if (e.key === 'Enter' && e.target instanceof Element && e.target.closest('[cmdk-root]'))
            e.preventDefault()
        }}
        onSubmit={(e) => {
          e.preventDefault()
          if (passo === 0) void gerarPrevia(e)
          else if (passo === 1) {
            if (!bloqueada) setPasso(2)
          } else void confirmar()
        }}
      >
        <section className="space-y-4 rounded-lg border bg-card p-4 shadow-card">
          <h2 ref={titulo} tabIndex={-1} className="text-base font-semibold outline-none">
            {passo + 1}. {PASSOS[passo]?.label}
          </h2>

          <div role="alert">
            {falha !== null && (
              <div className="space-y-2 rounded-md bg-destructive/12 p-3 text-sm text-destructive">
                <p>{falha.mensagem}</p>
                {falha.porLinha.length > 0 && (
                  <ul className="list-disc space-y-0.5 pl-5">
                    {falha.porLinha.slice(0, 50).map((e, i) => (
                      <li key={i}>
                        Linha {e.numero}, coluna {e.coluna}: {e.mensagem}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {passo === 0 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <SelectField
                  control={control}
                  name="tipo"
                  label="Tipo de entrada"
                  required
                  options={tipoLoteSchema.options.map((t) => ({
                    value: t,
                    label: ROTULO_TIPO_LOTE[t],
                  }))}
                  onValueChange={() => setValue('fornecedorId', '')}
                />
                <DateField
                  control={control}
                  name="data"
                  label="Data da entrada"
                  required
                  max={inicial.data}
                />
                {tipo === 'COMPRA' && (
                  <ComboboxField
                    control={control}
                    name="fornecedorId"
                    label="Fornecedor"
                    placeholder="Buscar fornecedor"
                    textoVazio="Nenhum fornecedor ativo encontrado."
                    podeLimpar
                    onSearch={async (texto) =>
                      (await buscarFornecedores(texto)).map((f) => ({
                        value: f.id,
                        label: f.nome,
                        descricao: f.contato ?? undefined,
                      }))
                    }
                    description="Opcional."
                  />
                )}
                <ComboboxField
                  control={control}
                  name="localPadraoId"
                  label="Local padrão"
                  options={opcoesLocal}
                  placeholder="Escolha onde fica"
                  textoVazio="Nenhum local ativo encontrado."
                  podeLimpar
                  description="Vale para as linhas sem a coluna local."
                />
              </div>
              <TextareaField
                control={control}
                name="obs"
                label="Observação"
                maxLength={500}
                description="Opcional."
              />

              <div className="space-y-2">
                <p id="arquivo-rotulo" className="text-sm font-medium">
                  Arquivo CSV
                  <span aria-hidden="true" className="text-destructive">
                    {' '}
                    *
                  </span>
                </p>
                <input
                  ref={entradaArquivo}
                  id="arquivo-csv"
                  type="file"
                  accept=".csv,text/csv"
                  hidden
                  onChange={aoEscolher}
                />
                <div
                  onDragOver={(e) => {
                    e.preventDefault()
                    setSobre(true)
                  }}
                  onDragLeave={() => setSobre(false)}
                  onDrop={aoSoltar}
                  className={cn(
                    'flex flex-col items-center gap-2 rounded-lg border border-dashed p-4 text-center transition-colors',
                    sobre ? 'border-primary bg-accent' : 'bg-muted/30',
                  )}
                >
                  {arquivo === null ? (
                    <p className="text-sm text-muted-foreground">
                      Arraste o arquivo CSV para cá ou escolha no computador.
                    </p>
                  ) : (
                    <p className="flex items-center gap-2 text-sm">
                      <FileUp className="size-4 text-muted-foreground" aria-hidden />
                      <span className="font-medium break-all">{arquivo.nome}</span>
                      <span className="text-muted-foreground">
                        ({Math.max(1, Math.round(arquivo.tamanho / 1024))} KB)
                      </span>
                    </p>
                  )}
                  {arquivo?.codificacao === 'windows-1252' && (
                    <p className="text-sm text-muted-foreground">
                      Lido como windows-1252 (o arquivo não estava em UTF-8).
                    </p>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    aria-describedby="arquivo-ajuda"
                    onClick={() => entradaArquivo.current?.click()}
                  >
                    <Upload aria-hidden />
                    {arquivo === null ? 'Escolher arquivo' : 'Trocar arquivo'}
                  </Button>
                </div>
                <div id="arquivo-ajuda" className="space-y-1 text-sm text-muted-foreground">
                  <p>Até 1 MB e 2000 linhas. Colunas aceitas:</p>
                  <ul className="flex flex-wrap gap-x-3 gap-y-1">
                    {COLUNAS_CSV.map((coluna) => (
                      <li key={coluna}>
                        <code className="rounded-md bg-muted px-1 py-0.5 text-xs">{coluna}</code>
                        {(COLUNAS_OBRIGATORIAS as readonly string[]).includes(coluna) && (
                          <span> (obrigatória)</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
                {erroArquivo !== null && (
                  <p role="alert" className="text-sm text-destructive">
                    {erroArquivo}
                  </p>
                )}
                <Button type="button" variant="ghost" size="sm" onClick={baixarModelo}>
                  <Download aria-hidden />
                  Baixar modelo de planilha
                </Button>
              </div>
            </div>
          )}

          {passo === 1 && p !== null && (
            <PassoPrevia
              previa={p}
              bloqueada={bloqueada}
              enviando={previa.isPending}
              erroArquivo={erroArquivo}
              entrada={entradaCorrigido}
              aoReenviar={(e) => void reenviar(e)}
            />
          )}

          {passo === 2 && p !== null && (
            <div className="space-y-4">
              <dl>
                <ResumoRow label="Tipo" value={ROTULO_TIPO_LOTE[getValues('tipo')]} />
                <ResumoRow label="Data" value={formatarDataCivil(getValues('data'))} />
                <ResumoRow label="Arquivo" value={arquivo?.nome ?? '-'} />
                <ResumoRow label="Itens" value={p.resumo.itens} />
                <ResumoRow label="Unidades que serão criadas" value={p.resumo.unidades} />
                <ResumoRow label="Peças que entram em saldo" value={p.resumo.pecasEmSaldo} />
                <ResumoRow
                  label="Custo total"
                  value={p.resumo.custoTotal === null ? '-' : formatarCentavos(p.resumo.custoTotal)}
                />
              </dl>
              <p className="text-sm text-muted-foreground">
                Depois de importado, o lote não pode ser editado.
              </p>
            </div>
          )}
        </section>

        <WizardFooter
          isFirst={passo === 0}
          isLast={ultimo}
          submitting={previa.isPending || importar.isPending}
          submitLabel={`Importar ${pluralizar(pecas, 'peça', 'peças')}`}
          onCancel={() => void navegar('/almoxarifado/entradas')}
          onBack={() => {
            setFalha(null)
            setPasso((n) => Math.max(0, n - 1))
          }}
          onNext={() => {
            if (passo === 0) void gerarPrevia()
            else if (!bloqueada) setPasso(2)
          }}
          nextDisabled={passo === 1 && bloqueada}
          nextLabel={passo === 0 ? 'Ver prévia' : 'Avançar'}
        />
        <p role="status" className="sr-only">
          {passo === 1 && p !== null ? descreverPrevia(p) : ''}
        </p>
      </form>
    </DetailPage>
  )
}

/** Frase do resumo da prévia, também lida pela região de status. */
function descreverPrevia(previa: PreviaImportacao): string {
  const partes = [
    `${pluralizar(previa.totalLinhas, 'linha lida', 'linhas lidas')}: ${pluralizar(previa.validas, 'pronta', 'prontas')} e ${pluralizar(previa.invalidas, 'com erro', 'com erro')}.`,
  ]
  if (previa.invalidas === 0 && previa.problemasGerais.length === 0)
    partes.push(
      `Entram ${pluralizar(previa.resumo.unidades, 'unidade', 'unidades')} e ${pluralizar(previa.resumo.pecasEmSaldo, 'peça', 'peças')} em saldo.`,
    )
  if (previa.jaImportado !== null)
    partes.push(
      `Este arquivo já foi importado no lote ${previa.jaImportado.numero}, em ${new Date(previa.jaImportado.em).toLocaleDateString('pt-BR')}.`,
    )
  return partes.join(' ')
}

interface PassoPreviaProps {
  previa: PreviaImportacao
  bloqueada: boolean
  enviando: boolean
  erroArquivo: string | null
  entrada: RefObject<HTMLInputElement | null>
  aoReenviar: (e: ChangeEvent<HTMLInputElement>) => void
}

function PassoPrevia({
  previa,
  bloqueada,
  enviando,
  erroArquivo,
  entrada,
  aoReenviar,
}: PassoPreviaProps) {
  const truncadas = previa.totalLinhas > previa.linhas.length
  const grupos = agruparErros(previa.linhas)
  const prontas = previa.linhas.filter((l) => l.situacao === 'ok')
  return (
    <div className="space-y-4">
      <p className="text-sm text-pretty">{descreverPrevia(previa)}</p>
      {bloqueada && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-destructive/12 p-3 text-sm text-destructive"
        >
          <p>
            {previa.jaImportado !== null
              ? 'Este arquivo já foi importado. Escolha outro arquivo.'
              : 'Corrija o arquivo e envie de novo.'}
          </p>
          <input
            ref={entrada}
            type="file"
            accept=".csv,text/csv"
            hidden
            aria-label="Arquivo corrigido"
            onChange={aoReenviar}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={enviando}
            onClick={() => entrada.current?.click()}
          >
            <Upload aria-hidden />
            Enviar o arquivo corrigido
          </Button>
        </div>
      )}
      {erroArquivo !== null && (
        <p role="alert" className="text-sm text-destructive">
          {erroArquivo}
        </p>
      )}
      {previa.problemasGerais.length > 0 && (
        <ul className="list-disc space-y-1 rounded-md bg-destructive/12 p-3 pl-8 text-sm text-destructive">
          {previa.problemasGerais.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}
      {grupos.length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Linhas com erro</h3>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => baixarCsv(csvDeErros(previa.linhas), 'erros-da-importacao.csv')}
            >
              <Download aria-hidden />
              Baixar os erros em CSV
            </Button>
          </div>
          <ul className="divide-y border-y text-sm">
            {grupos.map((g) => (
              <li
                key={`${g.coluna}:${g.mensagem}`}
                className="grid grid-cols-1 gap-1 py-2 md:grid-cols-[14rem_9rem_1fr] md:gap-3"
              >
                <span className="font-medium tabular-nums">{descreverLinhas(g.linhas)}</span>
                <span className="text-muted-foreground">Coluna: {g.rotulo}</span>
                <span className="text-pretty text-destructive">{g.mensagem}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {prontas.length > 0 && (
        <details className="group text-sm">
          <summary className="cursor-pointer rounded-md py-1 font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            Amostra das linhas prontas ({prontas.length})
          </summary>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">Primeiras linhas prontas do arquivo</caption>
              <thead className="bg-muted text-left">
                <tr>
                  {['Linha', 'Peça', 'Condição', 'Qtd', 'Código', 'Local'].map((t) => (
                    <th key={t} scope="col" className="px-3 py-2 font-medium">
                      {t}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {prontas.map((l) => (
                  <tr key={l.numero} className="align-top">
                    <td className="px-3 py-2 tabular-nums">{l.numero}</td>
                    <td className="px-3 py-2">{l.rotulo ?? '-'}</td>
                    <td className="px-3 py-2">{l.condicao ? ROTULO_CONDICAO[l.condicao] : '-'}</td>
                    <td className="px-3 py-2 tabular-nums">{l.quantidade ?? '-'}</td>
                    <td className="px-3 py-2">{l.codigo ?? '-'}</td>
                    <td className="px-3 py-2">{l.local ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
      {truncadas && (
        <p className="text-sm text-muted-foreground">
          A lista mostra todas as linhas com erro (até 200) e as 50 primeiras válidas.
        </p>
      )}
    </div>
  )
}
