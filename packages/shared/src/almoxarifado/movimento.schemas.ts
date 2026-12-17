import { z } from 'zod'
import { condicaoSchema } from '../catalogo/enums'
import { booleanoDeQuerySchema, listQuerySchema } from '../comum/listagem'
import { normalizarEspacos, textoSchema } from '../comum/texto'
import {
  motivoBaixaSchema,
  statusUnidadeSchema,
  tipoMovimentoSchema,
  type TipoMovimentoManual,
} from './enums'
import { MAX_FOTOS_POR_MOVIMENTO } from './arquivo.schemas'
import { localRefSchema } from './unidade.schemas'

export const MAX_UNIDADES_POR_OPERACAO = 200
export const MAX_SALDOS_POR_OPERACAO = 50
export const MAX_QTD_POR_ALVO_DE_SALDO = 5000

/** Texto obrigatório: motivo, justificativa ou observação do movimento. */
export const motivoSchema = textoSchema({
  min: 3,
  max: 500,
  vazio: 'Informe o motivo (pelo menos 3 caracteres)',
  longo: 'O motivo deve ter no máximo 500 caracteres',
})

/** Motivo que pode faltar: ausente, nulo ou vazio viram `null`; preenchido segue a regra do `motivoSchema`. */
const motivoOpcionalSchema = z
  .string()
  .nullable()
  .optional()
  .transform((valor) => {
    if (valor === null || valor === undefined) return null
    const texto = normalizarEspacos(valor)
    return texto === '' ? null : texto
  })
  .pipe(
    z
      .string()
      .min(3, { error: 'O motivo deve ter pelo menos 3 caracteres' })
      .max(500, { error: 'O motivo deve ter no máximo 500 caracteres' })
      .nullable(),
  )

/** Até 3 fotos, sem repetição. Ausente vale lista vazia. */
export const fotoIdsSchema = z
  .array(z.uuid({ error: 'Foto inválida' }))
  .max(MAX_FOTOS_POR_MOVIMENTO, {
    error: `No máximo ${MAX_FOTOS_POR_MOVIMENTO} fotos por movimento`,
  })
  .refine((ids) => new Set(ids).size === ids.length, { error: 'Foto repetida' })
  .optional()
  .transform((ids) => ids ?? [])

export const STATUS_DE_ORIGEM_DO_SALDO = [
  'DISPONIVEL',
  'EM_USO',
  'HIGIENIZACAO',
  'MANUTENCAO',
] as const

/** Um balde de peças por quantidade: variante, condição e onde está (local, só se disponível). */
export const alvoSaldoSchema = z
  .object({
    varianteId: z.uuid({ error: 'Escolha a variante' }),
    condicao: condicaoSchema,
    statusDe: z.enum(STATUS_DE_ORIGEM_DO_SALDO, { error: 'Status de origem inválido' }),
    localDeId: z.uuid({ error: 'Local inválido' }).nullable(),
    qtd: z
      .number({ error: 'Informe a quantidade' })
      .int({ error: 'A quantidade deve ser um número inteiro' })
      .min(1, { error: 'A quantidade mínima é 1' })
      .max(MAX_QTD_POR_ALVO_DE_SALDO, {
        error: `A quantidade máxima por balde é ${MAX_QTD_POR_ALVO_DE_SALDO}`,
      }),
  })
  .superRefine((alvo, ctx) => {
    if (alvo.statusDe === 'DISPONIVEL' && alvo.localDeId === null) {
      ctx.addIssue({ code: 'custom', message: 'Informe o local de origem', path: ['localDeId'] })
    }
    if (alvo.statusDe !== 'DISPONIVEL' && alvo.localDeId !== null) {
      ctx.addIssue({
        code: 'custom',
        message: 'Peças fora do almoxarifado não têm local',
        path: ['localDeId'],
      })
    }
  })
export type AlvoSaldo = z.infer<typeof alvoSaldoSchema>

const unidadesDoAlvoSchema = z
  .array(z.uuid({ error: 'Unidade inválida' }))
  .max(MAX_UNIDADES_POR_OPERACAO, {
    error: `No máximo ${MAX_UNIDADES_POR_OPERACAO} unidades por operação`,
  })
  .refine((ids) => new Set(ids).size === ids.length, { error: 'Unidade repetida' })
  .optional()
  .transform((ids) => ids ?? [])

const saldosDoAlvoSchema = z
  .array(alvoSaldoSchema)
  .max(MAX_SALDOS_POR_OPERACAO, {
    error: `No máximo ${MAX_SALDOS_POR_OPERACAO} baldes por operação`,
  })
  .optional()
  .transform((saldos) => saldos ?? [])

const camposAlvos = { unidades: unidadesDoAlvoSchema, saldos: saldosDoAlvoSchema }

function exigirAlgumAlvo(
  dados: { unidades: readonly string[]; saldos: readonly unknown[] },
  ctx: z.RefinementCtx,
): void {
  if (dados.unidades.length === 0 && dados.saldos.length === 0) {
    ctx.addIssue({ code: 'custom', message: 'Escolha pelo menos uma peça', path: ['unidades'] })
  }
}

/** O que a operação atinge: unidades por id e baldes de saldo. Pelo menos um alvo. */
export const alvosSchema = z.object(camposAlvos).superRefine(exigirAlgumAlvo)
export type AlvosInput = z.infer<typeof alvosSchema>

const localDeDestinoSchema = z.uuid({ error: 'Escolha o local de destino' })

function ramo<K extends TipoMovimentoManual, S extends z.ZodRawShape>(tipo: K, campos: S) {
  return z.object({ tipo: z.literal(tipo), ...camposAlvos, ...campos })
}

const saida = ramo('SAIDA', {
  destino: z.enum(['SEPARADA', 'EM_USO'], { error: 'Escolha o destino da saída' }),
  motivo: motivoOpcionalSchema,
}).superRefine(exigirAlgumAlvo)

const retorno = ramo('RETORNO', {
  destino: z.enum(['HIGIENIZACAO', 'DISPONIVEL'], { error: 'Escolha o destino do retorno' }),
  localParaId: z.uuid({ error: 'Local inválido' }).nullable().optional(),
  motivo: motivoOpcionalSchema,
})
  .superRefine(exigirAlgumAlvo)
  .superRefine((dados, ctx) => {
    if (dados.destino === 'DISPONIVEL' && (dados.localParaId ?? null) === null) {
      ctx.addIssue({
        code: 'custom',
        message: 'Escolha o local onde a peça será guardada',
        path: ['localParaId'],
      })
    }
  })

const transferenciaLocal = ramo('TRANSFERENCIA_LOCAL', {
  localParaId: localDeDestinoSchema,
}).superRefine(exigirAlgumAlvo)

const mudancaCondicao = ramo('MUDANCA_CONDICAO', {
  condicaoPara: condicaoSchema,
  motivo: motivoOpcionalSchema,
  fotoIds: fotoIdsSchema,
}).superRefine(exigirAlgumAlvo)

const restauracao = ramo('RESTAURACAO', {
  condicaoPara: z.enum(['SEMINOVA', 'USADA', 'DESGASTADA'], {
    error: 'A restauração leva a Seminova, Usada ou Desgastada',
  }),
  motivo: motivoSchema,
  fotoIds: fotoIdsSchema,
}).superRefine(exigirAlgumAlvo)

const envioHigienizacao = ramo('ENVIO_HIGIENIZACAO', {
  motivo: motivoOpcionalSchema,
}).superRefine(exigirAlgumAlvo)

const retornoHigienizacao = ramo('RETORNO_HIGIENIZACAO', {
  localParaId: localDeDestinoSchema,
  motivo: motivoOpcionalSchema,
}).superRefine(exigirAlgumAlvo)

const envioManutencao = ramo('ENVIO_MANUTENCAO', {
  motivo: motivoSchema,
  fotoIds: fotoIdsSchema,
}).superRefine(exigirAlgumAlvo)

const retornoManutencao = ramo('RETORNO_MANUTENCAO', {
  localParaId: localDeDestinoSchema,
  motivo: motivoOpcionalSchema,
}).superRefine(exigirAlgumAlvo)

const extravio = ramo('EXTRAVIO', { motivo: motivoSchema }).superRefine(exigirAlgumAlvo)

/**
 * Movimento manual, escolhido por `tipo`. A mudança de condição só exige motivo quando a condição
 * da peça muda; como isso depende de cada peça, a conferência fica no serviço.
 */
export const movimentarSchema = z.discriminatedUnion(
  'tipo',
  [
    saida,
    retorno,
    transferenciaLocal,
    mudancaCondicao,
    restauracao,
    envioHigienizacao,
    retornoHigienizacao,
    envioManutencao,
    retornoManutencao,
    extravio,
  ],
  { error: 'Escolha o tipo de movimento' },
)
export type MovimentarInput = z.infer<typeof movimentarSchema>

export const baixarSchema = z
  .object({
    ...camposAlvos,
    motivoBaixa: motivoBaixaSchema,
    motivo: motivoOpcionalSchema,
    fotoIds: fotoIdsSchema,
  })
  .superRefine(exigirAlgumAlvo)
export type BaixarInput = z.infer<typeof baixarSchema>

export const resultadoMovimentoSchema = z.object({
  operacaoId: z.uuid(),
  movimentos: z.number().int(),
})
export type ResultadoMovimento = z.infer<typeof resultadoMovimentoSchema>

export const movimentoSchema = z.object({
  id: z.uuid(),
  operacaoId: z.uuid(),
  tipo: tipoMovimentoSchema,
  em: z.iso.datetime(),
  usuario: z.object({ id: z.uuid(), nome: z.string() }),
  unidade: z.object({ id: z.uuid(), codigo: z.string() }).nullable(),
  variante: z.object({ id: z.uuid(), rotulo: z.string() }),
  qtd: z.number().int(),
  condicaoDe: condicaoSchema.nullable(),
  condicaoPara: condicaoSchema,
  statusDe: statusUnidadeSchema.nullable(),
  statusPara: statusUnidadeSchema,
  localDe: localRefSchema.nullable(),
  localPara: localRefSchema.nullable(),
  motivo: z.string().nullable(),
  motivoBaixa: motivoBaixaSchema.nullable(),
  origemRef: z.string().nullable(),
  lote: z.object({ id: z.uuid(), numero: z.number().int() }).nullable(),
  fotos: z.array(z.object({ id: z.uuid(), url: z.string() })),
})
export type Movimento = z.infer<typeof movimentoSchema>

export const ORDENACAO_MOVIMENTOS = ['em'] as const

export const listarMovimentosQuerySchema = listQuerySchema.extend({
  sort: z.enum(ORDENACAO_MOVIMENTOS).optional(),
  /** Do mais recente para o mais antigo, se nada for pedido. */
  order: z.enum(['asc', 'desc']).default('desc'),
  tipo: tipoMovimentoSchema.optional(),
  unidadeId: z.uuid().optional(),
  varianteId: z.uuid().optional(),
  operacaoId: z.uuid().optional(),
  comFotos: booleanoDeQuerySchema.optional(),
})
export type ListarMovimentosQuery = z.infer<typeof listarMovimentosQuerySchema>
