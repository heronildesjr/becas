import { zodResolver } from '@hookform/resolvers/zod'
import { Camera, LoaderCircle, Trash2, TriangleAlert, Volume2, VolumeOff } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { type TipoMovimentoManual, type UnidadeResumo } from '@becas/shared'
import {
  Button,
  EmptyState,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@becas/ui'
import { ErroApi, mensagemDeErro } from '@/lib/http-error'
import { useLocais } from '../api/locais.api'
import { useMovimentar } from '../api/movimentos.api'
import { buscarUnidadePorCodigo } from '../api/unidade-por-codigo'
import { classificarErrosDoMovimento } from '../lib/erros-movimento'
import {
  OPERACOES_DE_LEITURA,
  ROTULO_OPERACAO_DE_LEITURA,
  camposDaOperacao,
  motivoObrigatorioNaLeitura,
  schemaDaLeitura,
  valoresIniciaisDaLeitura,
} from '../lib/formulario-leitura'
import { montarMovimento, type MovimentoFormInput } from '../lib/formulario-movimento'
import { conferirCodigoLido } from '../lib/leitor'
import {
  MAX_LEITURAS,
  adicionarUnidade,
  anunciarLeitura,
  avaliarLinhas,
  errosPorUnidade,
  motivoDoBloqueio,
  removerUnidade,
  resumirLeituras,
  textoDoBotaoAplicar,
  type EventoDeLeitura,
} from '../lib/leituras'
import { pluralizar } from '../lib/rotulos'
import { guardarSilencio, somSilenciado, tocarBipe } from '../lib/som'
import { useFotosNovas } from '../lib/use-fotos-novas'
import { CamposDaLeitura } from './campos-da-leitura'
import { FotosCampo } from './fotos-campo'
import { BloqueioDeSaida } from '@/lib/bloqueio-de-saida'
import { LeitorCamera } from './leitor-camera'
import { LeitorCampo } from './leitor-campo'
import { ListaDeLeitura } from './lista-de-leitura'

const ID_DO_FORMULARIO = 'form-movimentacao-por-leitura'
const DESTAQUE_MS = 1600

/**
 * Movimentação em lote por leitura: escolhe a operação, preenche os campos uma vez e lê os códigos
 * (leitor USB, digitação ou câmera). Cada leitura vira uma linha com o estado atual e o previsto;
 * linha com problema trava o envio até sair da lista. O envio é uma chamada só, tudo ou nada.
 */
export function MovimentacaoPorLeitura({ ativa = true }: { ativa?: boolean }) {
  const locais = useLocais()
  const movimentar = useMovimentar()
  const fotos = useFotosNovas()
  const [tipo, setTipo] = useState<TipoMovimentoManual | ''>('')
  const [unidades, setUnidades] = useState<UnidadeResumo[]>([])
  const [errosDoServidor, setErrosDoServidor] = useState<Record<string, string>>({})
  const [avisos, setAvisos] = useState<string[]>([])
  const [anuncio, setAnuncio] = useState('')
  const [destacadaId, setDestacadaId] = useState<string | null>(null)
  const [cameraAberta, setCameraAberta] = useState(false)
  const [silenciado, setSilenciado] = useState(somSilenciado)
  const [lendo, setLendo] = useState(false)

  const lista = useRef<UnidadeResumo[]>([])
  const numeroDaLeitura = useRef(0)
  const temporizadorDoDestaque = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const leitorRef = useRef<HTMLInputElement>(null)
  const listaRef = useRef<HTMLUListElement>(null)
  const cameraAbertaRef = useRef(false)
  useEffect(() => {
    cameraAbertaRef.current = cameraAberta
  }, [cameraAberta])

  // a aba fica montada, mas escondida: a câmera fecha ao sair dela e não reabre sozinha ao voltar
  const [ativaAntes, setAtivaAntes] = useState(ativa)
  if (ativa !== ativaAntes) {
    setAtivaAntes(ativa)
    if (!ativa) setCameraAberta(false)
  }

  /** No celular, focar o campo abre o teclado virtual: só com mouse (ponteiro fino) e sem câmera aberta. */
  function focarLeitor() {
    if (cameraAbertaRef.current) return
    if (!window.matchMedia('(pointer: fine)').matches) return
    leitorRef.current?.focus()
  }

  useEffect(() => {
    focarLeitor()
    return () => clearTimeout(temporizadorDoDestaque.current)
  }, [])

  const { control, handleSubmit, setError, reset } = useForm<MovimentoFormInput>({
    defaultValues: valoresIniciaisDaLeitura(),
    // A regra depende da operação e da lista: o resolver é refeito a cada render.
    resolver: (valores, contexto, opcoes) => {
      const operacao = tipo === '' ? 'SAIDA' : tipo
      const obrigatorio =
        tipo !== '' && motivoObrigatorioNaLeitura(tipo, valores.condicaoPara, unidades)
      return zodResolver(schemaDaLeitura(operacao, obrigatorio))(valores, contexto, opcoes)
    },
  })
  const destino = useWatch({ control, name: 'destino' })
  const localParaId = useWatch({ control, name: 'localParaId' })
  const condicaoPara = useWatch({ control, name: 'condicaoPara' })
  const motivo = useWatch({ control, name: 'motivo' })
  const campos = useMemo<MovimentoFormInput>(
    () => ({ destino, localParaId, condicaoPara, motivo, motivoBaixa: '' }),
    [destino, localParaId, condicaoPara, motivo],
  )

  const motivoObrigatorio = tipo !== '' && motivoObrigatorioNaLeitura(tipo, condicaoPara, unidades)
  const linhas = useMemo(
    () =>
      tipo === '' ? avaliarLinhas([], 'SAIDA', campos) : avaliarLinhas(unidades, tipo, campos),
    [unidades, tipo, campos],
  )
  // Sem operação escolhida as peças ficam na lista sem avaliação.
  const linhasMostradas = useMemo(
    () =>
      tipo === ''
        ? unidades.map((unidade) => ({ unidade, problema: null, previsto: null }))
        : linhas,
    [tipo, unidades, linhas],
  )
  const resumo = resumirLeituras(linhasMostradas, errosDoServidor)
  const pedeFotos = tipo !== '' && camposDaOperacao(tipo).fotos

  function definirLista(novas: UnidadeResumo[]) {
    lista.current = novas
    setUnidades(novas)
  }

  function destacar(id: string) {
    setDestacadaId(id)
    clearTimeout(temporizadorDoDestaque.current)
    temporizadorDoDestaque.current = setTimeout(() => setDestacadaId(null), DESTAQUE_MS)
  }

  function registrar(evento: EventoDeLeitura, bipe: 'ok' | 'erro') {
    numeroDaLeitura.current += 1
    setAnuncio(anunciarLeitura(evento, numeroDaLeitura.current))
    tocarBipe(bipe)
    if (!somSilenciado()) navigator.vibrate?.(bipe === 'ok' ? 40 : [60, 40, 60])
  }

  async function ler(texto: string) {
    const total = () => lista.current.length
    const conferido = conferirCodigoLido(texto)
    if (!conferido.ok) {
      registrar({ tipo: 'invalida', motivo: conferido.motivo, total: total() }, 'erro')
      return
    }
    const { codigo } = conferido
    setLendo(true)
    try {
      const unidade = await buscarUnidadePorCodigo(codigo)
      const resultado = adicionarUnidade(lista.current, unidade)
      if (resultado.tipo === 'adicionada') {
        definirLista([...resultado.itens])
        setErrosDoServidor({})
        setAvisos([])
        destacar(unidade.id)
        registrar({ tipo: 'adicionada', unidade, total: total() }, 'ok')
      } else if (resultado.tipo === 'repetida') {
        destacar(resultado.id)
        listaRef.current
          ?.querySelector(`[data-linha="${resultado.id}"]`)
          ?.scrollIntoView({ block: 'nearest' })
        registrar({ tipo: 'repetida', codigo, total: total() }, 'erro')
      } else {
        registrar({ tipo: 'cheia', total: total() }, 'erro')
      }
    } catch (e) {
      if (e instanceof ErroApi && e.status === 404) {
        registrar({ tipo: 'desconhecida', codigo, total: total() }, 'erro')
      } else {
        registrar({ tipo: 'falha', codigo, total: total() }, 'erro')
      }
    } finally {
      setLendo(false)
    }
  }

  function remover(id: string) {
    // Mais novo primeiro na tela: o vizinho é o seguinte exibido, ou o anterior no fim.
    const exibidas = [...lista.current].reverse()
    const indice = exibidas.findIndex((u) => u.id === id)
    const vizinha = exibidas[indice + 1] ?? exibidas[indice - 1]
    const codigo = lista.current.find((u) => u.id === id)?.codigo ?? ''
    definirLista(removerUnidade(lista.current, id))
    setAnuncio(
      `${codigo} removida da lista. ${pluralizar(lista.current.length, 'peça lida', 'peças lidas')}.`,
    )
    setErrosDoServidor((atuais) =>
      Object.fromEntries(Object.entries(atuais).filter(([chave]) => chave !== id)),
    )
    requestAnimationFrame(() => {
      const alvo = vizinha
        ? listaRef.current?.querySelector<HTMLElement>(`[data-remover="${vizinha.id}"]`)
        : null
      if (alvo) alvo.focus()
      else focarLeitor()
    })
  }

  /** Leva ao primeiro problema da lista (a mais nova primeiro, como na tela) e põe o foco na linha. */
  function verProblema() {
    const alvo = [...linhasMostradas]
      .reverse()
      .find((l) => (errosDoServidor[l.unidade.id] ?? l.problema) !== null)
    if (!alvo) return
    const linha = listaRef.current?.querySelector<HTMLElement>(`[data-linha="${alvo.unidade.id}"]`)
    linha?.scrollIntoView({ block: 'center' })
    linha?.focus()
  }

  function removerComProblema() {
    const anteriores = lista.current
    const comProblema = new Set(
      linhasMostradas
        .filter((l) => (errosDoServidor[l.unidade.id] ?? l.problema) !== null)
        .map((l) => l.unidade.id),
    )
    if (comProblema.size === 0) return
    definirLista(anteriores.filter((u) => !comProblema.has(u.id)))
    setErrosDoServidor({})
    setAvisos([])
    const frase = `${pluralizar(comProblema.size, 'peça com problema removida', 'peças com problema removidas')}.`
    setAnuncio(frase)
    toast.success(frase, {
      action: { label: 'Desfazer', onClick: () => definirLista([...anteriores]) },
    })
    focarLeitor()
  }

  function limpar() {
    const anteriores = lista.current
    if (anteriores.length === 0) return
    definirLista([])
    setErrosDoServidor({})
    setAvisos([])
    toast.success(
      `Lista limpa: ${anteriores.length === 1 ? '1 peça' : `${anteriores.length} peças`}.`,
      {
        action: { label: 'Desfazer', onClick: () => definirLista([...anteriores]) },
      },
    )
    setAnuncio('Lista limpa. Nenhuma peça lida.')
    focarLeitor()
  }

  function trocarOperacao(valor: string) {
    const escolhida = OPERACOES_DE_LEITURA.find((t) => t === valor)
    if (escolhida === undefined) return
    setTipo(escolhida)
    const problemas = avaliarLinhas(unidades, escolhida, valoresIniciaisDaLeitura()).filter(
      (l) => l.problema !== null,
    ).length
    setAnuncio(
      `Operação: ${ROTULO_OPERACAO_DE_LEITURA[escolhida]}.${problemas > 0 ? ` ${pluralizar(problemas, 'peça não aceita', 'peças não aceitam')} esta operação.` : ''}`,
    )
    setErrosDoServidor({})
    setAvisos([])
    reset(valoresIniciaisDaLeitura())
  }

  function alternarSom() {
    const proximo = !silenciado
    setSilenciado(proximo)
    guardarSilencio(proximo)
  }

  async function aplicarOperacao(dados: MovimentoFormInput) {
    if (tipo === '') return
    setAvisos([])
    if (fotos.comErro) {
      setAvisos(['Uma foto não foi enviada: tente de novo ou remova antes de aplicar.'])
      return
    }
    const ids = unidades.map((u) => u.id)
    const corpo = montarMovimento(tipo, { unidades: ids, saldos: [] }, dados, fotos.ids)
    if (corpo === null) {
      setAvisos(['Confira os campos e tente de novo.'])
      return
    }
    try {
      const resultado = await movimentar.mutateAsync(corpo)
      const quantas = resultado.movimentos
      const frase = `${ROTULO_OPERACAO_DE_LEITURA[tipo]} aplicada a ${quantas === 1 ? '1 peça' : `${quantas} peças`}.`
      toast.success(frase)
      setAnuncio(frase)
      definirLista([])
      setErrosDoServidor({})
      reset(valoresIniciaisDaLeitura())
      for (const foto of fotos.fotos) fotos.remover(foto.chave)
      focarLeitor()
    } catch (e) {
      const erros = classificarErrosDoMovimento(e)
      setErrosDoServidor(errosPorUnidade(ids, erros.unidades))
      for (const [campo, mensagem] of Object.entries(erros.campos)) {
        if (
          campo === 'localParaId' ||
          campo === 'destino' ||
          campo === 'condicaoPara' ||
          campo === 'motivo'
        ) {
          setError(campo, { message: mensagem })
        }
      }
      fotos.marcarErrosDoServidor(erros.fotos)
      const gerais = [
        ...erros.gerais,
        ...erros.saldos.map((s) => `Saldo ${s.indice + 1}: ${s.mensagem}`),
      ]
      if (erros.unidades.length > 0) {
        gerais.unshift('Algumas peças não aceitaram a operação. Veja o motivo em cada linha.')
      }
      if (gerais.length > 0) setAvisos(gerais)
      else if (erros.unidades.length === 0) {
        toast.error(mensagemDeErro(e, 'Não foi possível aplicar a operação.'))
      }
    }
  }

  const semOperacao = tipo === ''
  const emEnvio = movimentar.isPending
  const bloqueado = semOperacao || !resumo.podeAplicar || emEnvio || fotos.emAndamento || lendo
  const porQueBloqueado = motivoDoBloqueio({
    semOperacao,
    resumo,
    lendo,
    fotosEmAndamento: fotos.emAndamento,
  })
  return (
    <div className="space-y-4">
      {/* a lista só zera depois de aplicar com sucesso (ou ao limpar): aí o aviso desliga sozinho */}
      <BloqueioDeSaida ativo={unidades.length > 0 || fotos.fotos.length > 0} />
      <section
        aria-labelledby="mov-passo-operacao"
        className="space-y-3 rounded-lg border bg-card p-4 shadow-card"
      >
        <h2 id="mov-passo-operacao" className="text-sm font-semibold">
          1. Operação
        </h2>
        <div className="max-w-sm space-y-1.5">
          <Label htmlFor="mov-operacao">Operação</Label>
          <Select value={tipo} onValueChange={trocarOperacao}>
            <SelectTrigger id="mov-operacao" className="w-full">
              <SelectValue placeholder="Escolha a operação" />
            </SelectTrigger>
            <SelectContent>
              {OPERACOES_DE_LEITURA.map((t) => (
                <SelectItem key={t} value={t}>
                  {ROTULO_OPERACAO_DE_LEITURA[t]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {tipo !== '' && (
          <form
            id={ID_DO_FORMULARIO}
            onSubmit={(e) => void handleSubmit(aplicarOperacao)(e)}
            noValidate
            className="space-y-4"
          >
            <CamposDaLeitura
              tipo={tipo}
              control={control}
              destino={destino}
              locais={locais.data ?? []}
              motivoObrigatorio={motivoObrigatorio}
            />
            {pedeFotos && <FotosCampo fotos={fotos} desabilitado={emEnvio} />}
          </form>
        )}
      </section>

      <section
        aria-labelledby="mov-passo-leitura"
        className="space-y-3 rounded-lg border bg-card p-4 shadow-card"
      >
        <h2 id="mov-passo-leitura" className="text-sm font-semibold">
          2. Leitura
        </h2>
        <div className="flex flex-wrap items-end gap-3">
          <LeitorCampo
            aoLer={(codigo) => void ler(codigo)}
            inputRef={leitorRef}
            className="min-w-64 flex-1"
          />
          <Button
            type="button"
            variant="outline"
            aria-expanded={cameraAberta}
            onClick={() => setCameraAberta((aberta) => !aberta)}
          >
            <Camera aria-hidden />
            {cameraAberta ? 'Fechar a câmera' : 'Ler com a câmera'}
          </Button>
          <Button type="button" variant="outline" aria-pressed={!silenciado} onClick={alternarSom}>
            {silenciado ? <VolumeOff aria-hidden /> : <Volume2 aria-hidden />}
            Som
          </Button>
        </div>
        {cameraAberta && ativa && (
          <LeitorCamera
            aoLer={(texto) => void ler(texto)}
            ultimaLeitura={anuncio}
            aoFechar={() => {
              setCameraAberta(false)
              leitorRef.current?.focus()
            }}
          />
        )}
        <p role="status" aria-live="polite" className="min-h-5 text-sm">
          {lendo && <LoaderCircle className="mr-1.5 inline size-4 animate-spin" aria-hidden />}
          {anuncio}
        </p>
      </section>

      <section aria-label="Peças lidas" className="space-y-2">
        {linhasMostradas.length === 0 ? (
          <div className="rounded-lg border border-dashed">
            <EmptyState
              title="Nenhuma peça lida ainda."
              description={`Aponte o leitor para a etiqueta (até ${MAX_LEITURAS} peças por operação).`}
            />
          </div>
        ) : (
          <ListaDeLeitura
            linhas={linhasMostradas}
            errosDoServidor={errosDoServidor}
            destacadaId={destacadaId}
            aoRemover={remover}
            listaRef={listaRef}
            esperaCampos={!semOperacao}
          />
        )}
        {avisos.length > 0 && (
          <div role="alert" className="space-y-1 text-sm text-destructive">
            {avisos.map((a) => (
              <p key={a}>{a}</p>
            ))}
          </div>
        )}
      </section>

      <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t bg-background px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:-mx-6 md:px-6">
        <div className="space-y-0.5">
          <p aria-live="off" className="text-sm font-medium">
            {semOperacao
              ? 'Escolha a operação'
              : `${ROTULO_OPERACAO_DE_LEITURA[tipo]}: ${resumo.texto}`}
          </p>
          {porQueBloqueado !== null && !semOperacao && (
            <p id="mov-porque" className="text-xs text-muted-foreground">
              {porQueBloqueado}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {resumo.comProblema > 0 && (
            <>
              <Button type="button" variant="outline" size="sm" onClick={verProblema}>
                <TriangleAlert aria-hidden />
                Ver o problema
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={removerComProblema}
                disabled={emEnvio}
              >
                <Trash2 aria-hidden />
                Remover as peças com problema
              </Button>
            </>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={limpar}
            disabled={unidades.length === 0 || emEnvio}
          >
            <Trash2 aria-hidden />
            Limpar a lista
          </Button>
          <Button
            type="submit"
            form={ID_DO_FORMULARIO}
            disabled={bloqueado || semOperacao}
            aria-describedby={porQueBloqueado !== null && !semOperacao ? 'mov-porque' : undefined}
          >
            {emEnvio && <LoaderCircle className="animate-spin" aria-hidden />}
            {textoDoBotaoAplicar(resumo.total)}
          </Button>
        </div>
      </div>
    </div>
  )
}
