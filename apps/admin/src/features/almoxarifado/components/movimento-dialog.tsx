import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { ROTULO_CONDICAO, ROTULO_MOTIVO_BAIXA, ROTULO_TIPO_MOVIMENTO } from '@becas/shared'
import {
  Button,
  ComboboxField,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  NumberField,
  SelectField,
  TextareaField,
  useDescarteProtegido,
} from '@becas/ui'
import { mensagemDeErro } from '@/lib/http-error'
import { useBaixar, useMovimentar } from '../api/movimentos.api'
import { useLocais } from '../api/locais.api'
import {
  classificarErrosDoMovimento,
  temErrosDetalhados,
  CAMPOS_DO_MOVIMENTO,
} from '../lib/erros-movimento'
import {
  ROTULO_ACAO,
  ROTULO_DESTINO_RETORNO,
  ROTULO_DESTINO_SAIDA,
  aceitaFotos,
  destinosDeRetorno,
  destinosDeSaida,
  exigeLocal,
  exigeMotivo,
  locaisParaTransferir,
  montarBaixa,
  montarMovimento,
  motivosDeBaixa,
  opcoesDeCondicao,
  schemaDoMovimento,
  valoresIniciaisDoMovimento,
  type AlvoMovimento,
  type MovimentoFormInput,
  type TipoDeAcao,
} from '../lib/formulario-movimento'
import { opcoesDeLocais } from '../lib/opcoes-locais'
import { useFotosNovas } from '../lib/use-fotos-novas'
import { FotosCampo } from './fotos-campo'

const DESCRICAO: Record<TipoDeAcao, string> = {
  SAIDA: 'A peça sai do local, separada para um evento ou já em uso.',
  RETORNO: 'A peça voltou. Diga se ela vai para higienização ou já volta ao local.',
  TRANSFERENCIA_LOCAL: 'A peça muda de lugar dentro do almoxarifado.',
  MUDANCA_CONDICAO: 'Registre o estado em que a peça ficou depois do uso.',
  RESTAURACAO: 'A peça melhorou de condição (por exemplo, depois de um conserto).',
  ENVIO_HIGIENIZACAO: 'A peça vai para lavagem ou passadoria.',
  RETORNO_HIGIENIZACAO: 'A peça voltou da higienização e já tem lugar.',
  ENVIO_MANUTENCAO: 'A peça vai para conserto.',
  RETORNO_MANUTENCAO: 'A peça voltou do conserto e já tem lugar.',
  EXTRAVIO: 'Não se sabe onde a peça está. Dá para recuperá-la depois, se aparecer.',
  BAIXA: 'Baixa não se desfaz. A peça sai do acervo e o código nunca volta a ser usado.',
}

/** "3 peças", "1 peça"; sem número válido, só "peças". */
function textoDasPecas(qtd: number | null | undefined): string {
  if (typeof qtd !== 'number' || Number.isNaN(qtd)) return 'peças'
  return qtd === 1 ? '1 peça' : `${qtd} peças`
}

/** Muda quando o alvo muda (outra unidade, outro balde): o formulário recomeça do zero. */
function chaveDoAlvo(tipo: TipoDeAcao, alvo: AlvoMovimento): string {
  const baldes = alvo.saldos.map((b) =>
    [b.varianteId, b.condicao, b.statusDe, b.localDeId ?? ''].join('/'),
  )
  return [tipo, ...alvo.unidades, ...baldes].join(':')
}

function Formulario({
  tipo,
  alvo,
  onFechar,
}: {
  tipo: TipoDeAcao
  alvo: AlvoMovimento
  onFechar: () => void
}) {
  const baixa = tipo === 'BAIXA'
  const movimentar = useMovimentar()
  const baixar = useBaixar()
  const locais = useLocais()
  const fotos = useFotosNovas()
  const [avisos, setAvisos] = useState<string[]>([])
  const schema = useMemo(() => schemaDoMovimento(tipo, alvo), [tipo, alvo])
  const { control, handleSubmit, setError, formState } = useForm<MovimentoFormInput>({
    resolver: zodResolver(schema),
    defaultValues: valoresIniciaisDoMovimento(tipo, alvo),
  })
  const destino = useWatch({ control, name: 'destino' })
  const condicaoPara = useWatch({ control, name: 'condicaoPara' })
  const qtd = useWatch({ control, name: 'qtd' })
  const emSaldo = alvo.maxQtd !== undefined
  const alterado = formState.isDirty || fotos.fotos.length > 0
  const cancelar = useDescarteProtegido(alterado, onFechar)

  const pedeMotivo = exigeMotivo(tipo, { condicaoPara, condicaoAtual: alvo.estado.condicao })
  const pedeLocal = exigeLocal(tipo, destino)
  const opcoesLocal = useMemo(
    () => opcoesDeLocais(locaisParaTransferir(locais.data ?? [], alvo.estado.localId)),
    [locais.data, alvo.estado.localId],
  )
  const emEnvio = movimentar.isPending || baixar.isPending

  const enviar = handleSubmit(async (dados) => {
    setAvisos([])
    if (fotos.comErro) {
      setAvisos(['Uma foto não foi enviada: tente de novo ou remova antes de gravar.'])
      return
    }
    const ids = fotos.ids
    try {
      if (tipo === 'BAIXA') {
        const corpo = montarBaixa(alvo, dados, ids)
        if (corpo === null) {
          setAvisos(['Confira os campos e tente de novo.'])
          return
        }
        await baixar.mutateAsync(corpo)
        toast.success(
          emSaldo
            ? `${textoDasPecas(qtd)} baixada${qtd === 1 ? '' : 's'}.`
            : `Peça ${alvo.rotulo} baixada.`,
        )
      } else {
        const corpo = montarMovimento(tipo, alvo, dados, ids)
        if (corpo === null) {
          setAvisos(['Confira os campos e tente de novo.'])
          return
        }
        await movimentar.mutateAsync(corpo)
        toast.success(
          `Movimento registrado: ${ROTULO_TIPO_MOVIMENTO[corpo.tipo]} de ${alvo.rotulo}.`,
        )
      }
      onFechar()
    } catch (e) {
      const erros = classificarErrosDoMovimento(e)
      for (const campo of CAMPOS_DO_MOVIMENTO) {
        const mensagem = erros.campos[campo]
        if (mensagem !== undefined) setError(campo, { message: mensagem })
      }
      fotos.marcarErrosDoServidor(erros.fotos)
      const linhas = [
        ...erros.unidades.map((u) => `${alvo.rotulo}: ${u.mensagem}`),
        ...erros.saldos.map((s) => `${alvo.rotulo}: ${s.mensagem}`),
        ...erros.gerais,
      ]
      if (linhas.length > 0) setAvisos(linhas)
      else if (!temErrosDetalhados(erros)) {
        toast.error(mensagemDeErro(e, 'Não foi possível registrar o movimento.'))
      }
    }
  })

  const opcoesDestino =
    tipo === 'SAIDA'
      ? destinosDeSaida(alvo.estado.status, alvo.rastreio).map((d) => ({
          value: d,
          label: ROTULO_DESTINO_SAIDA[d],
        }))
      : tipo === 'RETORNO'
        ? destinosDeRetorno(alvo.estado.status, alvo.rastreio).map((d) => ({
            value: d,
            label: ROTULO_DESTINO_RETORNO[d],
          }))
        : []

  const condicoes =
    tipo === 'MUDANCA_CONDICAO' || tipo === 'RESTAURACAO' ? opcoesDeCondicao(tipo, alvo) : []
  const opcoesCondicao = condicoes.map((c) => ({
    value: c,
    label:
      c === alvo.estado.condicao
        ? `Manter a condição atual (${ROTULO_CONDICAO[c]})`
        : ROTULO_CONDICAO[c],
  }))

  const rotuloMotivo = baixa
    ? 'Observação'
    : tipo === 'EXTRAVIO'
      ? 'O que se sabe sobre o extravio'
      : 'Motivo'

  return (
    <form onSubmit={(e) => void enviar(e)} noValidate className="space-y-4">
      {opcoesDestino.length > 0 && (
        <SelectField
          control={control}
          name="destino"
          label="Destino"
          options={opcoesDestino}
          required
        />
      )}
      {pedeLocal && (
        <ComboboxField
          control={control}
          name="localParaId"
          label={tipo === 'TRANSFERENCIA_LOCAL' ? 'Levar para' : 'Guardar em'}
          options={opcoesLocal}
          placeholder="Escolha o local"
          textoVazio="Nenhum local encontrado."
          required
        />
      )}
      {emSaldo && (
        <NumberField
          control={control}
          name="qtd"
          label="Quantidade"
          min={1}
          max={alvo.maxQtd}
          step={1}
          sufixo={`de ${alvo.maxQtd ?? 0}`}
          required
        />
      )}
      {condicoes.length > 0 && (
        <SelectField
          control={control}
          name="condicaoPara"
          label={tipo === 'RESTAURACAO' ? 'Nova condição' : 'Condição agora'}
          options={opcoesCondicao}
          placeholder="Escolha a condição"
          required
        />
      )}
      {baixa && (
        <SelectField
          control={control}
          name="motivoBaixa"
          label="Motivo da baixa"
          options={motivosDeBaixa(alvo.estado.status).map((m) => ({
            value: m,
            label: ROTULO_MOTIVO_BAIXA[m],
          }))}
          required
        />
      )}
      <TextareaField
        control={control}
        name="motivo"
        label={rotuloMotivo}
        required={pedeMotivo}
        rows={3}
        description={pedeMotivo ? undefined : 'Opcional.'}
      />
      {(baixa || aceitaFotos(tipo)) && <FotosCampo fotos={fotos} desabilitado={emEnvio} />}
      <div role="alert" className="space-y-1 text-sm text-destructive">
        {avisos.map((a) => (
          <p key={a}>{a}</p>
        ))}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={cancelar} disabled={emEnvio}>
          Cancelar
        </Button>
        <Button
          type="submit"
          variant={baixa ? 'destructive' : 'default'}
          disabled={emEnvio || fotos.emAndamento}
        >
          {emEnvio && <LoaderCircle className="animate-spin" aria-hidden />}
          {baixa ? `Baixar ${textoDasPecas(emSaldo ? qtd : 1)}` : ROTULO_ACAO[tipo]}
        </Button>
      </DialogFooter>
    </form>
  )
}

export interface AlvoDoDialogo {
  tipo: TipoDeAcao
  alvo: AlvoMovimento
}

interface Props {
  aberto: boolean
  /** Mantido ao fechar, para a animação de saída. */
  acao: AlvoDoDialogo
  onOpenChange: (aberto: boolean) => void
  /** Para a tela decidir onde o foco cai ao fechar (por exemplo, quando a linha de origem sumiu). */
  aoDevolverFoco?: (evento: Event) => void
}

export function MovimentoDialog({ aberto, acao, onOpenChange, aoDevolverFoco }: Props) {
  const { tipo, alvo } = acao
  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg" onCloseAutoFocus={aoDevolverFoco}>
        <DialogHeader>
          <DialogTitle>
            {ROTULO_ACAO[tipo]}: {alvo.rotulo}
          </DialogTitle>
          <DialogDescription>
            {alvo.descricao ? `${alvo.descricao}. ` : ''}
            {DESCRICAO[tipo]}
          </DialogDescription>
        </DialogHeader>
        <Formulario
          key={chaveDoAlvo(tipo, alvo)}
          tipo={tipo}
          alvo={alvo}
          onFechar={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  )
}
