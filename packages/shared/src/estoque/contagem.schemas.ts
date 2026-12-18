import { z } from 'zod'
import { codigoSchema } from '../almoxarifado/codigo'
import { motivoSchema } from '../almoxarifado/movimento.schemas'
import { localRefSchema, varianteDoEstoqueSchema } from '../almoxarifado/unidade.schemas'
import { condicaoSchema, rastreioSchema } from '../catalogo/enums'
import { listQuerySchema } from '../comum/listagem'
import { textoOpcionalSchema } from '../comum/texto'
import {
  SITUACOES_ITEM,
  origemItemContagemSchema,
  situacaoItemSchema,
  statusContagemSchema,
  type SituacaoItem,
} from './enums'

/**
 * Contratos da contagem de inventário (§2 e §4.4 do plano da F3). Na contagem aberta e cega, o
 * servidor omite números do sistema: os campos marcados "ausente na cega aberta" são opcionais.
 */

export const MAX_CODIGOS_POR_LEITURA = 50
export const MAX_BALDES_POR_GRAVACAO = 100
export const MAX_QTD_CONTADA = 100_000
/** Limites do retrato na abertura (§2.1). */
export const MAX_UNIDADES_NO_RETRATO = 5000
export const MAX_BALDES_NO_RETRATO = 2000

/** "contagem:<id>": o `origemRef` dos movimentos da aprovação. */
export function origemRefDaContagem(contagemId: string): string {
  return `contagem:${contagemId}`
}

export const abrirContagemSchema = z
  .object({
    localId: z.uuid({ error: 'Local inválido' }).nullable(),
    tipoPecaId: z.uuid({ error: 'Tipo de peça inválido' }).nullable(),
    cega: z.boolean().default(true),
    obs: textoOpcionalSchema(500, 'A observação deve ter no máximo 500 caracteres')
      .optional()
      .transform((obs) => obs ?? null),
  })
  .superRefine((dados, ctx) => {
    if (dados.localId === null && dados.tipoPecaId === null) {
      ctx.addIssue({
        code: 'custom',
        message: 'Escolha um local ou um tipo de peça',
        path: ['localId'],
      })
    }
  })
export type AbrirContagemInput = z.infer<typeof abrirContagemSchema>

/** Leitura de códigos de unidade num local. Códigos repetidos (já normalizados) são recusados. */
export const leiturasSchema = z.object({
  localId: z.uuid({ error: 'Escolha o local da leitura' }),
  codigos: z
    .array(codigoSchema)
    .min(1, { error: 'Leia pelo menos um código' })
    .max(MAX_CODIGOS_POR_LEITURA, {
      error: `No máximo ${MAX_CODIGOS_POR_LEITURA} códigos por leitura`,
    })
    .superRefine((codigos, ctx) => {
      const vistos = new Set<string>()
      codigos.forEach((codigo, indice) => {
        if (vistos.has(codigo)) {
          ctx.addIssue({ code: 'custom', message: 'Código repetido', path: [indice] })
        }
        vistos.add(codigo)
      })
    }),
})
export type LeiturasInput = z.infer<typeof leiturasSchema>

export const removerLeiturasSchema = z.object({
  unidadeIds: z
    .array(z.uuid({ error: 'Unidade inválida' }))
    .min(1, { error: 'Escolha pelo menos uma leitura' })
    .max(MAX_CODIGOS_POR_LEITURA, {
      error: `No máximo ${MAX_CODIGOS_POR_LEITURA} leituras por vez`,
    })
    .refine((ids) => new Set(ids).size === ids.length, { error: 'Leitura repetida' }),
})
export type RemoverLeiturasInput = z.infer<typeof removerLeiturasSchema>

export const qtdContadaSchema = z
  .number({ error: 'Informe a quantidade contada' })
  .int({ error: 'Use um número inteiro' })
  .min(0, { error: 'A quantidade não pode ser negativa' })
  .max(MAX_QTD_CONTADA, { error: `A quantidade máxima é ${MAX_QTD_CONTADA}` })

/** Contagem por balde (variante x condição x local), em valor absoluto: regravar substitui. */
export const quantidadeContadaSchema = z.object({
  varianteId: z.uuid({ error: 'Escolha a variante' }),
  condicao: condicaoSchema,
  localId: z.uuid({ error: 'Escolha o local' }),
  qtdContada: qtdContadaSchema,
})
export type QuantidadeContada = z.infer<typeof quantidadeContadaSchema>

export const quantidadesSchema = z.object({
  itens: z
    .array(quantidadeContadaSchema)
    .min(1, { error: 'Informe pelo menos uma quantidade' })
    .max(MAX_BALDES_POR_GRAVACAO, {
      error: `No máximo ${MAX_BALDES_POR_GRAVACAO} linhas por gravação`,
    })
    .superRefine((itens, ctx) => {
      const vistos = new Set<string>()
      itens.forEach((item, indice) => {
        const chave = `${item.varianteId}|${item.condicao}|${item.localId}`
        if (vistos.has(chave)) {
          ctx.addIssue({
            code: 'custom',
            message: 'Linha repetida: mesma variante, condição e local',
            path: [indice, 'varianteId'],
          })
        }
        vistos.add(chave)
      })
    }),
})
export type QuantidadesInput = z.infer<typeof quantidadesSchema>

export const encerrarContagemSchema = z.object({
  naoContadosComoZero: z.boolean().default(false),
})
export type EncerrarContagemInput = z.infer<typeof encerrarContagemSchema>

export const cancelarContagemSchema = z.object({ motivo: motivoSchema })
export type CancelarContagemInput = z.infer<typeof cancelarContagemSchema>

const usuarioRefSchema = z.object({ id: z.uuid(), nome: z.string() })

export const escopoContagemSchema = z.object({
  local: localRefSchema.nullable(),
  tipoPeca: z.object({ id: z.uuid(), nome: z.string() }).nullable(),
})
export type EscopoContagem = z.infer<typeof escopoContagemSchema>

/** Na cega aberta só os numeradores aparecem: sem denominadores e sem `encontrados`. */
export const progressoContagemSchema = z.object({
  unidadesLidas: z.number().int(),
  baldesContados: z.number().int(),
  /** Itens fora do retrato; ausente na cega aberta. */
  encontrados: z.number().int().optional(),
  unidadesEsperadas: z.number().int().optional(),
  baldesEsperados: z.number().int().optional(),
  /**
   * Fora da cega aberta: quantas das esperadas já foram lidas ou contadas, e quantas peças e
   * grupos apareceram fora do previsto. `unidadesLidas` e `baldesContados` somam os dois.
   */
  unidadesEsperadasLidas: z.number().int().optional(),
  baldesEsperadosContados: z.number().int().optional(),
  unidadesEncontradas: z.number().int().optional(),
  baldesEncontrados: z.number().int().optional(),
})
export type ProgressoContagem = z.infer<typeof progressoContagemSchema>

/** Itens por situação; todas as situações presentes (zero quando não há). */
export const resumoContagemSchema = z.record(situacaoItemSchema, z.number().int())
export type ResumoContagem = z.infer<typeof resumoContagemSchema>

export function resumoVazio(): Record<SituacaoItem, number> {
  return Object.fromEntries(SITUACOES_ITEM.map((situacao) => [situacao, 0])) as Record<
    SituacaoItem,
    number
  >
}

export const contagemResumoSchema = z.object({
  id: z.uuid(),
  numero: z.number().int(),
  status: statusContagemSchema,
  escopo: escopoContagemSchema,
  cega: z.boolean(),
  abertaEm: z.iso.datetime(),
  abertaPor: usuarioRefSchema,
  /** Ausente na cega aberta. */
  progresso: progressoContagemSchema.optional(),
  /** Itens fora de `OK`; ausente na cega aberta e enquanto não há classificação. */
  divergencias: z.number().int().optional(),
})
export type ContagemResumo = z.infer<typeof contagemResumoSchema>

export const contagemSchema = contagemResumoSchema.extend({
  obs: z.string().nullable(),
  progresso: progressoContagemSchema,
  /** Ausente na cega aberta. */
  resumo: resumoContagemSchema.optional(),
  encerradaEm: z.iso.datetime().nullable(),
  aprovadaEm: z.iso.datetime().nullable(),
  aprovadaPor: usuarioRefSchema.nullable(),
  canceladaEm: z.iso.datetime().nullable(),
  canceladaPor: usuarioRefSchema.nullable(),
  motivoCancelamento: z.string().nullable(),
  operacaoAjusteId: z.uuid().nullable(),
})
export type Contagem = z.infer<typeof contagemSchema>

export const itemContagemSchema = z.object({
  id: z.uuid(),
  /** Ausente nas unidades da cega aberta (diria se a peça lida era esperada). */
  origem: origemItemContagemSchema.optional(),
  rastreio: rastreioSchema,
  variante: varianteDoEstoqueSchema,
  unidade: z.object({ id: z.uuid(), codigo: z.string() }).nullable(),
  condicao: condicaoSchema,
  /**
   * Onde o sistema tinha a peça: o local do retrato; na unidade encontrada, o local dela na hora da
   * leitura; no balde encontrado, o contado. Ausente nas unidades da cega aberta.
   */
  local: localRefSchema.nullable().optional(),
  localContado: localRefSchema.nullable(),
  /**
   * Quantidade no sistema. Com situação, a usada na divergência (a de agora, ou a gravada na
   * aprovação); sem situação, a do retrato. Ausente na cega aberta.
   */
  qtdSistema: z.number().int().optional(),
  qtdContada: z.number().int().nullable(),
  contadoEm: z.iso.datetime().nullable(),
  contadoPor: usuarioRefSchema.nullable(),
  /** Ausente na cega aberta. Depois da aprovação, a gravada. */
  situacao: situacaoItemSchema.optional(),
  /** Contado menos atual; ausente na cega aberta. */
  divergencia: z.number().int().nullable().optional(),
  /** Explicação da pendência ou da alteração. */
  texto: z.string().nullable().optional(),
})
export type ItemContagem = z.infer<typeof itemContagemSchema>

/** Resposta da leitura: na cega aberta, só "registrada" (sem situação). */
export const resultadoLeiturasSchema = z.object({
  lidas: z.array(
    z.object({
      codigo: z.string(),
      unidadeId: z.uuid(),
      situacao: situacaoItemSchema.optional(),
    }),
  ),
})
export type ResultadoLeituras = z.infer<typeof resultadoLeiturasSchema>

export const resultadoAprovacaoSchema = z.object({
  contagem: contagemSchema,
  movimentos: z.object({
    faltas: z.number().int(),
    sobras: z.number().int(),
    transferencias: z.number().int(),
  }),
  foraDoAjuste: z.object({ alterados: z.number().int(), pendencias: z.number().int() }),
})
export type ResultadoAprovacao = z.infer<typeof resultadoAprovacaoSchema>

export const ORDENACAO_CONTAGENS = ['numero', 'abertaEm'] as const

export const listarContagensQuerySchema = listQuerySchema.extend({
  sort: z.enum(ORDENACAO_CONTAGENS).optional(),
  status: statusContagemSchema.optional(),
})
export type ListarContagensQuery = z.infer<typeof listarContagensQuerySchema>

/** `situacao` como filtro é 400 na cega aberta (regra do service, não do schema). */
export const listarItensContagemQuerySchema = listQuerySchema.extend({
  situacao: situacaoItemSchema.optional(),
  rastreio: rastreioSchema.optional(),
  localId: z.uuid().optional(),
})
export type ListarItensContagemQuery = z.infer<typeof listarItensContagemQuerySchema>
