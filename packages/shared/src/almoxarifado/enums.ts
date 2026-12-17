import { z } from 'zod'

export const STATUS_UNIDADE = [
  'DISPONIVEL',
  'SEPARADA',
  'EM_USO',
  'HIGIENIZACAO',
  'MANUTENCAO',
  'EXTRAVIADA',
  'BAIXADA',
] as const
export const statusUnidadeSchema = z.enum(STATUS_UNIDADE, { error: 'Escolha um status válido' })
export type StatusUnidade = z.infer<typeof statusUnidadeSchema>

export const ROTULO_STATUS: Record<StatusUnidade, string> = {
  DISPONIVEL: 'Disponível',
  SEPARADA: 'Separada',
  EM_USO: 'Em uso',
  HIGIENIZACAO: 'Em higienização',
  MANUTENCAO: 'Em manutenção',
  EXTRAVIADA: 'Extraviada',
  BAIXADA: 'Baixada',
}

/** Só estes status têm local (RA-04); nos demais o status explica onde a peça está. */
export const STATUS_COM_LOCAL = ['DISPONIVEL', 'SEPARADA'] as const

/** Os status fora do almoxarifado que o `SaldoFora` projeta (peças por quantidade). */
export const STATUS_FORA = ['EM_USO', 'HIGIENIZACAO', 'MANUTENCAO'] as const
export type StatusFora = (typeof STATUS_FORA)[number]

export function statusTemLocal(status: StatusUnidade): boolean {
  return status === 'DISPONIVEL' || status === 'SEPARADA'
}

/** Na ordem do CONTEXT (RA-02). */
export const TIPOS_MOVIMENTO = [
  'ENTRADA_COMPRA',
  'ENTRADA_LEGADO',
  'SAIDA',
  'RETORNO',
  'TRANSFERENCIA_LOCAL',
  'MUDANCA_CONDICAO',
  'RESTAURACAO',
  'ENVIO_HIGIENIZACAO',
  'RETORNO_HIGIENIZACAO',
  'ENVIO_MANUTENCAO',
  'RETORNO_MANUTENCAO',
  'AJUSTE_INVENTARIO',
  'EXTRAVIO',
  'BAIXA',
] as const
export const tipoMovimentoSchema = z.enum(TIPOS_MOVIMENTO, {
  error: 'Escolha um tipo de movimento',
})
export type TipoMovimento = z.infer<typeof tipoMovimentoSchema>

export const ROTULO_TIPO_MOVIMENTO: Record<TipoMovimento, string> = {
  ENTRADA_COMPRA: 'Entrada por compra',
  ENTRADA_LEGADO: 'Entrada de acervo',
  SAIDA: 'Saída',
  RETORNO: 'Retorno',
  TRANSFERENCIA_LOCAL: 'Transferência de local',
  MUDANCA_CONDICAO: 'Mudança de condição',
  RESTAURACAO: 'Restauração',
  ENVIO_HIGIENIZACAO: 'Envio para higienização',
  RETORNO_HIGIENIZACAO: 'Retorno da higienização',
  ENVIO_MANUTENCAO: 'Envio para manutenção',
  RETORNO_MANUTENCAO: 'Retorno da manutenção',
  AJUSTE_INVENTARIO: 'Ajuste de inventário',
  EXTRAVIO: 'Extravio',
  BAIXA: 'Baixa',
}

/** O que `POST /movimentos` aceita: tudo menos entradas, ajuste de inventário e baixa. */
export const TIPOS_MOVIMENTO_MANUAL = [
  'SAIDA',
  'RETORNO',
  'TRANSFERENCIA_LOCAL',
  'MUDANCA_CONDICAO',
  'RESTAURACAO',
  'ENVIO_HIGIENIZACAO',
  'RETORNO_HIGIENIZACAO',
  'ENVIO_MANUTENCAO',
  'RETORNO_MANUTENCAO',
  'EXTRAVIO',
] as const satisfies readonly TipoMovimento[]
export type TipoMovimentoManual = (typeof TIPOS_MOVIMENTO_MANUAL)[number]

export const MOTIVOS_BAIXA = ['DESGASTE', 'AVARIA', 'EXTRAVIO', 'VENDA', 'DOACAO'] as const
export const motivoBaixaSchema = z.enum(MOTIVOS_BAIXA, { error: 'Escolha o motivo da baixa' })
export type MotivoBaixa = z.infer<typeof motivoBaixaSchema>

export const ROTULO_MOTIVO_BAIXA: Record<MotivoBaixa, string> = {
  DESGASTE: 'Desgaste',
  AVARIA: 'Avaria',
  EXTRAVIO: 'Extravio',
  VENDA: 'Venda',
  DOACAO: 'Doação',
}

export const TIPOS_LOCAL = ['SALA', 'ESTANTE', 'ARARA', 'PRATELEIRA', 'CAIXA', 'OUTRO'] as const
export const tipoLocalSchema = z.enum(TIPOS_LOCAL, { error: 'Escolha o tipo do local' })
export type TipoLocal = z.infer<typeof tipoLocalSchema>

export const ROTULO_TIPO_LOCAL: Record<TipoLocal, string> = {
  SALA: 'Sala',
  ESTANTE: 'Estante',
  ARARA: 'Arara',
  PRATELEIRA: 'Prateleira',
  CAIXA: 'Caixa',
  OUTRO: 'Outro',
}

export const TIPOS_LOTE = ['COMPRA', 'LEGADO'] as const
export const tipoLoteSchema = z.enum(TIPOS_LOTE, { error: 'Escolha o tipo de entrada' })
export type TipoLote = z.infer<typeof tipoLoteSchema>

export const ROTULO_TIPO_LOTE: Record<TipoLote, string> = {
  COMPRA: 'Compra',
  LEGADO: 'Acervo legado',
}
