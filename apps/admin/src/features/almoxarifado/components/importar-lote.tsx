import { zodResolver } from '@hookform/resolvers/zod'
import { Download, FileUp } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import {
  COLUNAS_CSV,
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

function baixarModelo() {
  const blob = new Blob(['﻿', MODELO_CSV], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'modelo-importacao-de-lote.csv'
  document.body.append(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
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

  async function escolherArquivo(e: ChangeEvent<HTMLInputElement>) {
    const escolhido = e.target.files?.[0]
    e.target.value = ''
    if (escolhido === undefined) return
    const problema = validarArquivoCsv(escolhido)
    if (problema !== null) {
      setArquivo(null)
      setErroArquivo(problema)
      return
    }
    const lido = decodificarCsv(new Uint8Array(await escolhido.arrayBuffer()))
    const excesso = validarTextoCsv(lido.texto)
    if (excesso !== null) {
      setArquivo(null)
      setErroArquivo(excesso)
      return
    }
    setErroArquivo(null)
    setArquivo({
      nome: escolhido.name,
      tamanho: escolhido.size,
      ultimaAlteracao: escolhido.lastModified,
      texto: lido.texto,
      codificacao: lido.codificacao,
    })
  }

  const gerarPrevia = handleSubmit(async (valores) => {
    if (arquivo === null) {
      setErroArquivo('Escolha o arquivo CSV.')
      return
    }
    const parametros = paraParametros(valores, arquivo.nome)
    const chave = chaveDaPrevia(parametros, arquivo)
    setFalha(null)
    if (resultado?.chave === chave) {
      setPasso(1)
      return
    }
    try {
      const nova = await previa.mutateAsync({ texto: arquivo.texto, parametros })
      setResultado({ chave, previa: nova })
      setPasso(1)
    } catch (e) {
      setResultado(null)
      setFalha(interpretarFalhaDeImportacao(e))
    }
  })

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
                <label htmlFor="arquivo-csv" className="text-sm font-medium">
                  Arquivo CSV <span aria-hidden>*</span>
                </label>
                <input
                  id="arquivo-csv"
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(e) => void escolherArquivo(e)}
                  aria-describedby="arquivo-ajuda"
                  className="block w-full text-sm file:mr-3 file:h-9 file:cursor-pointer file:rounded-md file:border file:bg-background file:px-3 file:text-sm file:font-medium"
                />
                <p id="arquivo-ajuda" className="text-sm text-muted-foreground">
                  Até 1 MB e 2000 linhas. Colunas aceitas: {COLUNAS_CSV.join(', ')}. As quatro
                  primeiras são obrigatórias.
                </p>
                {arquivo !== null && (
                  <p className="flex items-center gap-2 text-sm">
                    <FileUp className="size-4 text-muted-foreground" aria-hidden />
                    {arquivo.nome} ({Math.max(1, Math.round(arquivo.tamanho / 1024))} KB)
                    {arquivo.codificacao === 'windows-1252' && (
                      <span className="text-muted-foreground">
                        · lido como windows-1252 (o arquivo não estava em UTF-8)
                      </span>
                    )}
                  </p>
                )}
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

          {passo === 1 && p !== null && <PassoPrevia previa={p} />}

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
        {passo === 1 && bloqueada && p !== null && (
          <p className="text-sm text-muted-foreground">
            {p.jaImportado !== null
              ? 'Este arquivo já foi importado. Escolha outro arquivo.'
              : 'Corrija o arquivo e envie de novo.'}
          </p>
        )}
      </form>
    </DetailPage>
  )
}

function PassoPrevia({ previa }: { previa: PreviaImportacao }) {
  const truncadas = previa.totalLinhas > previa.linhas.length
  return (
    <div className="space-y-4">
      {previa.jaImportado !== null && (
        <p role="status" className="rounded-md bg-destructive/12 p-3 text-sm text-destructive">
          Este arquivo já foi importado no lote {previa.jaImportado.numero}, em{' '}
          {new Date(previa.jaImportado.em).toLocaleDateString('pt-BR')}.
        </p>
      )}
      {previa.problemasGerais.length > 0 && (
        <ul className="list-disc space-y-1 rounded-md bg-destructive/12 p-3 pl-8 text-sm text-destructive">
          {previa.problemasGerais.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}
      <dl>
        <ResumoRow label="Linhas lidas" value={previa.totalLinhas} />
        <ResumoRow label="Linhas válidas" value={previa.validas} />
        <ResumoRow label="Linhas com erro" value={previa.invalidas} />
        <ResumoRow label="Itens" value={previa.resumo.itens} />
        <ResumoRow label="Unidades" value={previa.resumo.unidades} />
        <ResumoRow label="Peças em saldo" value={previa.resumo.pecasEmSaldo} />
      </dl>
      {previa.linhas.length > 0 && (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm">
            <caption className="sr-only">
              Linhas do arquivo: as com erro e as primeiras válidas
            </caption>
            <thead className="bg-muted text-left">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">
                  Linha
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Peça
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Condição
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Qtd
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Código
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Local
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Situação
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {previa.linhas.map((l) => (
                <tr key={l.numero} className="align-top">
                  <td className="px-3 py-2 tabular-nums">{l.numero}</td>
                  <td className="px-3 py-2">{l.rotulo ?? '-'}</td>
                  <td className="px-3 py-2">{l.condicao ? ROTULO_CONDICAO[l.condicao] : '-'}</td>
                  <td className="px-3 py-2 tabular-nums">{l.quantidade ?? '-'}</td>
                  <td className="px-3 py-2">{l.codigo ?? '-'}</td>
                  <td className="px-3 py-2">{l.local ?? '-'}</td>
                  <td className="px-3 py-2">
                    {l.situacao === 'ok' ? (
                      'Pronta'
                    ) : (
                      <ul className="space-y-0.5 text-destructive">
                        {l.erros.map((e, i) => (
                          <li key={i}>
                            {e.coluna}: {e.mensagem}
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {truncadas && (
        <p className="text-sm text-muted-foreground">
          A lista mostra todas as linhas com erro (até 200) e as 50 primeiras válidas.
        </p>
      )}
    </div>
  )
}
