import { z } from 'zod'
import {
  CONDICOES,
  TIPOS_MOVIMENTO_MANUAL,
  type Condicao,
  type TipoMovimentoManual,
  type UnidadeResumo,
} from '@becas/shared'
import { exigeLocal, aceitaFotos, type MovimentoFormInput } from './formulario-movimento'

/** Operações da tela de leitura: as dez do almoxarifado, as mesmas da ficha. */
export const OPERACOES_DE_LEITURA: readonly TipoMovimentoManual[] = TIPOS_MOVIMENTO_MANUAL

export const ROTULO_OPERACAO_DE_LEITURA: Record<TipoMovimentoManual, string> = {
  SAIDA: 'Saída',
  RETORNO: 'Retorno',
  TRANSFERENCIA_LOCAL: 'Transferência de local',
  MUDANCA_CONDICAO: 'Mudança de condição',
  RESTAURACAO: 'Restauração',
  ENVIO_HIGIENIZACAO: 'Envio para higienização',
  RETORNO_HIGIENIZACAO: 'Volta da higienização',
  ENVIO_MANUTENCAO: 'Envio para manutenção',
  RETORNO_MANUTENCAO: 'Volta da manutenção',
  EXTRAVIO: 'Extravio',
}

export interface CamposDaOperacao {
  /** Pede o destino (SAIDA e RETORNO). */
  destino: boolean
  /** Pede a condição nova. */
  condicao: boolean
  /** Aceita fotos (até 3, valem para a operação toda). */
  fotos: boolean
}

export function camposDaOperacao(tipo: TipoMovimentoManual): CamposDaOperacao {
  return {
    destino: tipo === 'SAIDA' || tipo === 'RETORNO',
    condicao: tipo === 'MUDANCA_CONDICAO' || tipo === 'RESTAURACAO',
    fotos: aceitaFotos(tipo),
  }
}

/**
 * Condições que o seletor oferece em lote. Cada linha confere a sua (uma peça já pior que a
 * escolhida sai marcada), por isso a lista é a escala inteira, menos `NOVA`: ela nunca é destino.
 */
export function condicoesDoLote(): Condicao[] {
  return CONDICOES.filter((c) => c !== 'NOVA')
}

export function valoresIniciaisDaLeitura(): MovimentoFormInput {
  return { destino: '', localParaId: '', condicaoPara: '', motivo: '', motivoBaixa: '' }
}

const motivoNormalizado = (texto: string): string => texto.replace(/\s+/g, ' ').trim()

/**
 * O motivo é obrigatório em manutenção, restauração e extravio; na mudança de condição, quando
 * alguma peça da lista muda de condição de fato (manter a condição não pede motivo).
 */
export function motivoObrigatorioNaLeitura(
  tipo: TipoMovimentoManual,
  condicaoPara: string,
  unidades: readonly Pick<UnidadeResumo, 'condicao'>[],
): boolean {
  if (tipo === 'ENVIO_MANUTENCAO' || tipo === 'RESTAURACAO' || tipo === 'EXTRAVIO') return true
  if (tipo === 'MUDANCA_CONDICAO') {
    return condicaoPara !== '' && unidades.some((u) => u.condicao !== condicaoPara)
  }
  return false
}

/** Regras dos campos da operação, ditas antes do envio e no campo certo. A API tem a palavra final. */
export function schemaDaLeitura(tipo: TipoMovimentoManual, motivoObrigatorio: boolean) {
  return z
    .object({
      destino: z.string(),
      localParaId: z.string(),
      condicaoPara: z.string(),
      motivo: z.string().max(500, { error: 'O motivo deve ter no máximo 500 caracteres' }),
      motivoBaixa: z.string(),
    })
    .superRefine((dados, ctx) => {
      const adicionar = (path: keyof MovimentoFormInput, message: string) =>
        ctx.addIssue({ code: 'custom', message, path: [path] })
      if (camposDaOperacao(tipo).destino && dados.destino === '') {
        adicionar('destino', 'Escolha o destino')
      }
      if (exigeLocal(tipo, dados.destino) && dados.localParaId === '') {
        adicionar('localParaId', 'Escolha o local')
      }
      if (camposDaOperacao(tipo).condicao && dados.condicaoPara === '') {
        adicionar('condicaoPara', 'Escolha a condição')
      }
      const motivo = motivoNormalizado(dados.motivo)
      if (motivoObrigatorio && motivo.length < 3) {
        adicionar('motivo', 'Informe o motivo (pelo menos 3 caracteres)')
      } else if (motivo !== '' && motivo.length < 3) {
        adicionar('motivo', 'O motivo deve ter pelo menos 3 caracteres')
      }
    })
}
