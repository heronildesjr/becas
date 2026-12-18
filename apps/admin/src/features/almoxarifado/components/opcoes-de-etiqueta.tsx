import { RotateCcw } from 'lucide-react'
import { useId } from 'react'
import {
  Button,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
} from '@becas/ui'
import {
  MODELOS,
  MODELOS_DE_FOLHA,
  ehModeloDeFolha,
  etiquetasPorFolha,
  inteiroLimitado,
  MAX_COPIAS,
  type Deslocamento,
  type ModeloDeFolha,
} from '../lib/etiquetas-layout'
import { CampoEmMm } from './campo-em-mm'

interface Props {
  modelo: ModeloDeFolha
  aoMudarModelo: (modelo: ModeloDeFolha) => void
  inicio: number
  aoMudarInicio: (inicio: number) => void
  copias: number
  aoMudarCopias: (copias: number) => void
  barras: boolean
  aoMudarBarras: (ligado: boolean) => void
  deslocamento: Deslocamento
  aoMudarDeslocamento: (deslocamento: Deslocamento) => void
}

/** Opções da impressão: modelo da folha, onde começar, cópias, código de barras e calibração. */
export function OpcoesDeEtiqueta({
  modelo,
  aoMudarModelo,
  inicio,
  aoMudarInicio,
  copias,
  aoMudarCopias,
  barras,
  aoMudarBarras,
  deslocamento,
  aoMudarDeslocamento,
}: Props) {
  const idModelo = useId()
  const idInicio = useId()
  const idCopias = useId()
  const idBarras = useId()
  const idBarrasAjuda = useId()
  const spec = MODELOS[modelo]
  const rolo = modelo === 'ROLO'
  const semBarras = spec.barras === 'nao'
  const calibrado = deslocamento.xMm !== 0 || deslocamento.yMm !== 0

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5 md:col-span-2">
          <Label htmlFor={idModelo}>Modelo da folha</Label>
          <Select
            value={modelo}
            onValueChange={(v) => {
              if (ehModeloDeFolha(v)) aoMudarModelo(v)
            }}
          >
            <SelectTrigger id={idModelo} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MODELOS_DE_FOLHA.map((id) => (
                <SelectItem key={id} value={id}>
                  {MODELOS[id].rotulo}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">{spec.descricao}</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={idInicio}>Começar na posição</Label>
          <Input
            id={idInicio}
            type="number"
            inputMode="numeric"
            min={1}
            max={etiquetasPorFolha(modelo)}
            disabled={rolo}
            value={inicio}
            onChange={(e) =>
              aoMudarInicio(
                inteiroLimitado(e.target.valueAsNumber, 1, etiquetasPorFolha(modelo), 1),
              )
            }
          />
          <p className="text-xs text-muted-foreground">
            {rolo ? 'Não vale para rolo.' : 'Para aproveitar uma folha já usada.'}
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={idCopias}>Cópias por unidade</Label>
          <Input
            id={idCopias}
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_COPIAS}
            value={copias}
            onChange={(e) =>
              aoMudarCopias(inteiroLimitado(e.target.valueAsNumber, 1, MAX_COPIAS, 1))
            }
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center gap-2">
          <Switch
            id={idBarras}
            checked={barras && !semBarras}
            disabled={semBarras}
            onCheckedChange={aoMudarBarras}
            aria-describedby={idBarrasAjuda}
          />
          <Label htmlFor={idBarras}>Incluir código de barras</Label>
        </div>
        <p id={idBarrasAjuda} className="text-xs text-muted-foreground">
          {semBarras
            ? 'Este modelo é pequeno demais: sai só o QR e o código em texto.'
            : 'O QR e o código em texto saem sempre.'}
        </p>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Calibração deste modelo</legend>
        <p className="text-xs text-muted-foreground">
          Se a impressão sair deslocada, ajuste em milímetros e imprima de novo. O ajuste fica
          guardado neste navegador, por modelo.
        </p>
        <div className="flex flex-wrap items-end gap-4">
          <CampoEmMm
            rotulo="Deslocamento horizontal"
            valor={deslocamento.xMm}
            aoMudar={(xMm) => aoMudarDeslocamento({ ...deslocamento, xMm })}
          />
          <CampoEmMm
            rotulo="Deslocamento vertical"
            valor={deslocamento.yMm}
            aoMudar={(yMm) => aoMudarDeslocamento({ ...deslocamento, yMm })}
          />
          <Button
            type="button"
            variant="outline"
            disabled={!calibrado}
            onClick={() => aoMudarDeslocamento({ xMm: 0, yMm: 0 })}
          >
            <RotateCcw aria-hidden />
            Zerar o ajuste
          </Button>
        </div>
      </fieldset>
    </div>
  )
}
