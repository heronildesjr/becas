import { useMemo } from 'react'
import type { Control } from 'react-hook-form'
import { ROTULO_CONDICAO, type Local, type TipoMovimentoManual } from '@becas/shared'
import { ComboboxField, SelectField, TextareaField } from '@becas/ui'
import { camposDaOperacao, condicoesDoLote } from '../lib/formulario-leitura'
import {
  ROTULO_DESTINO_RETORNO,
  ROTULO_DESTINO_SAIDA,
  exigeLocal,
  type MovimentoFormInput,
} from '../lib/formulario-movimento'
import { locaisParaGuardar, opcoesDeLocais } from '../lib/opcoes-locais'

interface Props {
  tipo: TipoMovimentoManual
  control: Control<MovimentoFormInput>
  destino: string
  locais: readonly Local[]
  motivoObrigatorio: boolean
}

const DESTINOS = {
  SAIDA: Object.entries(ROTULO_DESTINO_SAIDA).map(([value, label]) => ({ value, label })),
  RETORNO: Object.entries(ROTULO_DESTINO_RETORNO).map(([value, label]) => ({ value, label })),
}

/** Campos que valem para todas as peças da lista, conforme a operação. */
export function CamposDaLeitura({ tipo, control, destino, locais, motivoObrigatorio }: Props) {
  const campos = camposDaOperacao(tipo)
  const opcoesLocal = useMemo(() => opcoesDeLocais(locaisParaGuardar(locais)), [locais])
  const opcoesCondicao = useMemo(
    () => condicoesDoLote().map((c) => ({ value: c, label: ROTULO_CONDICAO[c] })),
    [],
  )
  const pedeLocal = exigeLocal(tipo, destino)
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {campos.destino && (tipo === 'SAIDA' || tipo === 'RETORNO') && (
        <SelectField
          control={control}
          name="destino"
          label="Destino"
          options={DESTINOS[tipo]}
          placeholder="Escolha o destino"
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
      {campos.condicao && (
        <SelectField
          control={control}
          name="condicaoPara"
          label={tipo === 'RESTAURACAO' ? 'Nova condição' : 'Condição agora'}
          options={opcoesCondicao}
          placeholder="Escolha a condição"
          required
        />
      )}
      <div className="md:col-span-2">
        <TextareaField
          control={control}
          name="motivo"
          label={tipo === 'EXTRAVIO' ? 'O que se sabe sobre o extravio' : 'Motivo'}
          required={motivoObrigatorio}
          rows={2}
          description={motivoObrigatorio ? undefined : 'Opcional.'}
        />
      </div>
    </div>
  )
}
