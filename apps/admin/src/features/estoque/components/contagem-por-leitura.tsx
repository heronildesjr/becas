import { Camera, LoaderCircle, Undo2, Volume2, VolumeOff } from 'lucide-react'
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import type { Contagem } from '@becas/shared'
import { Badge, Button, ComboboxField, EmptyState } from '@becas/ui'
import {
  LeitorCamera,
  LeitorCampo,
  conferirCodigoLido,
  guardarSilencio,
  opcoesDeLocais,
  pluralizar,
  somSilenciado,
  tocarBipe,
  useLocais,
} from '@/features/almoxarifado'
import { mensagemDeErro } from '@/lib/http-error'
import { useLerCodigos, useRemoverLeituras } from '../api/contagens.api'
import { estaCega, locaisDaContagem } from '../lib/contagens'
import {
  acrescentarLeitura,
  SITUACAO_NA_LEITURA,
  anunciarLeituraDaContagem,
  erroDoCodigo,
  fraseNova,
  marcarDesfeita,
  motivoDaRecusa,
  type LeituraDaSessao,
} from '../lib/leituras-contagem'

interface Pendente {
  codigo: string
  localId: string
  localCaminho: string
}

interface Props {
  contagem: Contagem
  /** A sub-aba está visível: fora dela a câmera fecha e não reabre sozinha. */
  ativa: boolean
  /** Leituras desta sessão, guardadas pela página para sobreviver à troca de aba. */
  leituras: LeituraDaSessao[]
  setLeituras: Dispatch<SetStateAction<LeituraDaSessao[]>>
  /**
   * Quantas leituras ainda esperam o servidor (na fila ou em envio). A página usa para segurar o
   * encerramento enquanto houver leitura no caminho (F3-REV-14).
   */
  aoMudarFila?: (pendentes: number) => void
}

function TextoDaLinha({ leitura }: { leitura: LeituraDaSessao }) {
  if (leitura.tipo === 'recusada') {
    return <span className="text-destructive">Recusada: {leitura.mensagem}</span>
  }
  if (leitura.tipo === 'desfeita') {
    return <span className="text-muted-foreground">Leitura desfeita</span>
  }
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      Registrada
      {leitura.situacao !== undefined && (
        <Badge variant={leitura.situacao === 'OK' ? 'neutral' : 'warning'}>
          {SITUACAO_NA_LEITURA[leitura.situacao]}
        </Badge>
      )}
    </span>
  )
}

/**
 * Contagem de peças com etiqueta: escolhe o local onde está lendo e lê os códigos (leitor USB,
 * digitação ou câmera). Cada código vai ao servidor sozinho, numa fila: uma peça recusada não
 * derruba as outras e leituras rápidas não disputam a mesma contagem. Na contagem cega a resposta
 * é só "registrada".
 */
export function ContagemPorLeitura({ contagem, ativa, leituras, setLeituras, aoMudarFila }: Props) {
  const ler = useLerCodigos(contagem.id)
  const remover = useRemoverLeituras(contagem.id)
  const locais = useLocais()
  const opcoes = opcoesDeLocais(locaisDaContagem(contagem.escopo, locais.data ?? []))
  const { control } = useForm<{ localId: string }>({
    defaultValues: { localId: contagem.escopo.local?.id ?? '' },
  })
  const localId = useWatch({ control, name: 'localId' })
  const [anuncio, setAnuncio] = useState('')
  const [lendo, setLendo] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const [cameraAberta, setCameraAberta] = useState(false)
  const [silenciado, setSilenciado] = useState(somSilenciado)
  const leitorRef = useRef<HTMLInputElement>(null)
  const cameraRef = useRef<HTMLButtonElement>(null)
  const ultimasRef = useRef<HTMLHeadingElement>(null)
  const fila = useRef<Pendente[]>([])
  const processando = useRef(false)
  const chave = useRef(0)
  const cega = estaCega(contagem)

  // a sub-aba fica montada, mas escondida: a câmera fecha ao sair dela
  const [ativaAntes, setAtivaAntes] = useState(ativa)
  if (ativa !== ativaAntes) {
    setAtivaAntes(ativa)
    if (!ativa) setCameraAberta(false)
  }

  const ponteiroFino = () => window.matchMedia('(pointer: fine)').matches

  /** No celular, focar o campo abre o teclado: só com ponteiro fino e sem câmera aberta. */
  function focarLeitor() {
    if (cameraAberta) return
    if (!ponteiroFino()) return
    leitorRef.current?.focus()
  }

  function avisarFila() {
    aoMudarFila?.(fila.current.length + (processando.current ? 1 : 0))
  }

  useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches) return
    leitorRef.current?.focus()
  }, [])

  function anunciar(leitura: LeituraDaSessao) {
    setAnuncio((anterior) => fraseNova(anterior, anunciarLeituraDaContagem(leitura)))
  }

  function registrar(leitura: LeituraDaSessao) {
    setLeituras((atuais) => acrescentarLeitura(atuais, leitura))
    anunciar(leitura)
    const bipe = leitura.tipo === 'recusada' ? 'erro' : 'ok'
    tocarBipe(bipe)
    if (!somSilenciado()) navigator.vibrate?.(bipe === 'ok' ? 40 : [60, 40, 60])
  }

  function novaChave(): number {
    chave.current += 1
    return chave.current
  }

  async function processarFila() {
    if (processando.current) return
    processando.current = true
    setLendo(true)
    try {
      for (;;) {
        const atual = fila.current.shift()
        if (atual === undefined) break
        avisarFila()
        try {
          const resposta = await ler.mutateAsync({
            localId: atual.localId,
            codigos: [atual.codigo],
          })
          const lida = resposta.lidas[0]
          registrar({
            chave: novaChave(),
            codigo: lida?.codigo ?? atual.codigo,
            tipo: 'registrada',
            mensagem: '',
            unidadeId: lida?.unidadeId ?? null,
            ...(lida?.situacao === undefined ? {} : { situacao: lida.situacao }),
            localCaminho: atual.localCaminho,
          })
        } catch (erro) {
          registrar({
            chave: novaChave(),
            codigo: atual.codigo,
            tipo: 'recusada',
            mensagem: motivoDaRecusa(erro, atual.codigo),
            unidadeId: null,
            localCaminho: atual.localCaminho,
          })
          if (!erroDoCodigo(erro)) {
            // problema da contagem ou do local, não do código: os próximos falhariam igual
            const restantes = fila.current.length
            fila.current = []
            setAviso(
              `${mensagemDeErro(erro)}${restantes > 0 ? ` ${pluralizar(restantes, 'leitura na fila foi descartada', 'leituras na fila foram descartadas')}: leia de novo.` : ''}`,
            )
          }
        }
      }
    } finally {
      processando.current = false
      setLendo(false)
      avisarFila()
    }
  }

  function receber(texto: string) {
    const conferido = conferirCodigoLido(texto)
    const local = opcoes.find((o) => o.value === localId)
    if (!conferido.ok) {
      registrar({
        chave: novaChave(),
        codigo: conferido.codigo === '' ? texto : conferido.codigo,
        tipo: 'recusada',
        mensagem: conferido.motivo,
        unidadeId: null,
        localCaminho: local?.label ?? '-',
      })
      return
    }
    if (!local) {
      setAviso('Escolha o local onde está lendo antes de ler os códigos.')
      tocarBipe('erro')
      return
    }
    setAviso(null)
    fila.current.push({ codigo: conferido.codigo, localId, localCaminho: local.label })
    avisarFila()
    void processarFila()
  }

  async function desfazer(leitura: LeituraDaSessao) {
    if (leitura.unidadeId === null) return
    try {
      await remover.mutateAsync([leitura.unidadeId])
      const unidadeId = leitura.unidadeId
      setLeituras((atuais) => marcarDesfeita(atuais, unidadeId))
      anunciar({ ...leitura, tipo: 'desfeita' })
      // o botão Desfazer some com a linha desfeita: no toque, o foco vai ao título da lista, para
      // não abrir o teclado nem cair no body (F3-B-03)
      if (ponteiroFino() && !cameraAberta) focarLeitor()
      else ultimasRef.current?.focus()
    } catch (e) {
      toast.error(mensagemDeErro(e, 'Não foi possível desfazer a leitura.'))
    }
  }

  function alternarSom() {
    const proximo = !silenciado
    setSilenciado(proximo)
    guardarSilencio(proximo)
  }

  const semLocal = localId === ''

  return (
    <div className="space-y-4">
      <section
        aria-labelledby="contar-local"
        className="space-y-3 rounded-lg border bg-card p-4 shadow-card"
      >
        <h2 id="contar-local" className="text-sm font-semibold">
          1. Onde você está lendo
        </h2>
        <div className="max-w-md">
          <ComboboxField
            control={control}
            name="localId"
            label="Local da leitura"
            placeholder="Escolha o local"
            description={
              contagem.escopo.local
                ? `Dentro de ${contagem.escopo.local.caminho}. Peça lida em outro local do que o sistema tem vira transferência na aprovação.`
                : 'Qualquer local ativo. Peça lida em outro local do que o sistema tem vira transferência na aprovação.'
            }
            textoVazio="Nenhum local ativo neste escopo."
            options={opcoes}
            required
          />
        </div>
      </section>

      <section
        aria-labelledby="contar-leitura"
        className="space-y-3 rounded-lg border bg-card p-4 shadow-card"
      >
        <h2 id="contar-leitura" className="text-sm font-semibold">
          2. Leitura
        </h2>
        {cega && (
          <p className="text-xs text-pretty text-muted-foreground">
            Contagem cega: cada leitura só diz se foi registrada. O que o sistema esperava aparece
            ao encerrar.
          </p>
        )}
        <div className="flex flex-wrap items-end gap-3">
          <LeitorCampo
            aoLer={receber}
            inputRef={leitorRef}
            className="w-full min-w-0 sm:w-auto sm:min-w-64 sm:flex-1"
          />
          <Button
            ref={cameraRef}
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
            aoLer={receber}
            ultimaLeitura={anuncio}
            aoFechar={() => {
              setCameraAberta(false)
              // no toque, focar o campo abriria o teclado: o foco volta ao botão (F3-B-08)
              if (ponteiroFino()) leitorRef.current?.focus()
              else cameraRef.current?.focus()
            }}
          />
        )}
        <p role="status" aria-live="polite" className="min-h-5 text-sm">
          {lendo && <LoaderCircle className="mr-1.5 inline size-4 animate-spin" aria-hidden />}
          {anuncio}
        </p>
        {semLocal && (
          <p className="text-xs text-muted-foreground">
            Escolha o local da leitura para começar a ler.
          </p>
        )}
        {aviso && (
          <p role="alert" className="text-sm text-destructive">
            {aviso}
          </p>
        )}
      </section>

      <section aria-labelledby="contar-ultimas" className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id="contar-ultimas"
            ref={ultimasRef}
            tabIndex={-1}
            className="text-sm font-semibold outline-none"
          >
            Últimas leituras desta sessão
          </h2>
          <p className="text-xs text-muted-foreground">
            {pluralizar(contagem.progresso.unidadesLidas, 'peça lida', 'peças lidas')} na contagem
          </p>
        </div>
        {leituras.length === 0 ? (
          <div className="rounded-lg border border-dashed">
            <EmptyState
              title="Nenhuma leitura nesta sessão."
              description="Aponte o leitor para a etiqueta. Ler a mesma peça de novo não conta duas vezes."
            />
          </div>
        ) : (
          <ul className="divide-y rounded-lg border">
            {leituras.map((leitura) => (
              <li
                key={leitura.chave}
                className="flex flex-col gap-2 p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="font-mono font-medium">{leitura.codigo}</p>
                  <p className="text-xs break-words text-muted-foreground">
                    {leitura.localCaminho}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <TextoDaLinha leitura={leitura} />
                  {leitura.tipo === 'registrada' && leitura.unidadeId !== null && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={remover.isPending}
                      aria-label={`Desfazer a leitura de ${leitura.codigo}`}
                      onClick={() => void desfazer(leitura)}
                    >
                      <Undo2 aria-hidden />
                      Desfazer
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
