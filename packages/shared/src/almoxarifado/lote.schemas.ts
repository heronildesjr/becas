import { z } from 'zod'
import { condicaoSchema, rastreioSchema } from '../catalogo/enums'
import { centavosSchema } from '../comum/dinheiro'
import { dataSchema, hojeNoFuso } from '../comum/data'
import { listQuerySchema } from '../comum/listagem'
import { textoOpcionalSchema } from '../comum/texto'
import { codigoLegadoSchema } from './codigo'
import { tipoLoteSchema } from './enums'
import { localRefSchema, varianteDoEstoqueSchema } from './unidade.schemas'

export const MAX_ITENS_LOTE = 100
export const MAX_UNIDADES_POR_ITEM = 500
export const MAX_QTD_SALDO_POR_ITEM = 5000
export const MAX_UNIDADES_POR_LOTE = 2000

/** Data de aquisição: existe no calendário e não é futura (no fuso do negócio). */
export const dataDoLoteSchema = dataSchema.refine((data) => data <= hojeNoFuso(), {
  error: 'A data não pode ser futura',
})

const obsSchema = textoOpcionalSchema(500, 'A observação deve ter no máximo 500 caracteres')

export const loteItemEntradaSchema = z
  .object({
    varianteId: z.uuid({ error: 'Escolha a variante' }),
    /**
     * O controle da peça (por unidade ou por quantidade) que a tela mostrava ao montar o item. Se o
     * tipo mudou de rastreio enquanto o lote era preenchido, a entrada é recusada com 409.
     */
    rastreioEsperado: rastreioSchema,
    condicao: condicaoSchema,
    localId: z.uuid({ error: 'Escolha o local' }),
    qtd: z
      .number({ error: 'Informe a quantidade' })
      .int({ error: 'A quantidade deve ser um número inteiro' })
      .min(1, { error: 'A quantidade mínima é 1' })
      .max(MAX_QTD_SALDO_POR_ITEM, {
        error: `A quantidade máxima por item é ${MAX_QTD_SALDO_POR_ITEM}`,
      }),
    custoUnit: centavosSchema.nullable(),
    /** Códigos que já estão nas peças do acervo; vazio ou nulo gera os códigos. */
    codigos: z
      .array(codigoLegadoSchema)
      .max(MAX_UNIDADES_POR_ITEM, {
        error: `No máximo ${MAX_UNIDADES_POR_ITEM} códigos por item`,
      })
      .nullable(),
    /**
     * Só em lote de acervo: o movimento de baixa que esta entrada corrige. Cada baixa só é corrigida
     * uma vez. Em peça por quantidade, `qtd` vai de 1 até a quantidade da baixa.
     */
    corrigeBaixaId: z.uuid({ error: 'Baixa inválida' }).nullable(),
  })
  .superRefine((item, ctx) => {
    if (item.codigos !== null && item.codigos.length !== item.qtd) {
      ctx.addIssue({
        code: 'custom',
        message: 'Informe um código para cada peça',
        path: ['codigos'],
      })
    }
    const vistos = new Set<string>()
    item.codigos?.forEach((codigo, indice) => {
      if (vistos.has(codigo)) {
        ctx.addIssue({
          code: 'custom',
          message: 'Código repetido neste lote',
          path: ['codigos', indice],
        })
      }
      vistos.add(codigo)
    })
    // peça por unidade: uma baixa é de uma peça, a correção também. Por quantidade, de 1 até a
    // quantidade da baixa (a conferência com a baixa é do motor)
    if (item.corrigeBaixaId !== null && item.rastreioEsperado === 'UNITARIO' && item.qtd !== 1) {
      ctx.addIssue({
        code: 'custom',
        message: 'A correção de baixa de uma peça com etiqueta vale para uma peça por vez',
        path: ['qtd'],
      })
    }
  })
export type LoteItemEntradaInput = z.infer<typeof loteItemEntradaSchema>

export const criarLoteSchema = z
  .object({
    tipo: tipoLoteSchema,
    data: dataDoLoteSchema,
    fornecedorId: z.uuid({ error: 'Fornecedor inválido' }).nullable(),
    obs: obsSchema,
    itens: z
      .array(loteItemEntradaSchema)
      .min(1, { error: 'Adicione pelo menos uma peça' })
      .max(MAX_ITENS_LOTE, { error: `No máximo ${MAX_ITENS_LOTE} itens por entrada` }),
  })
  .superRefine((lote, ctx) => {
    if (lote.tipo === 'LEGADO' && lote.fornecedorId !== null) {
      ctx.addIssue({
        code: 'custom',
        message: 'Entrada de acervo não tem fornecedor',
        path: ['fornecedorId'],
      })
    }
    const vistos = new Set<string>()
    lote.itens.forEach((item, i) => {
      if (lote.tipo === 'COMPRA' && item.codigos !== null) {
        ctx.addIssue({
          code: 'custom',
          message: 'A etiqueta de uma compra é sempre gerada pelo sistema',
          path: ['itens', i, 'codigos'],
        })
      }
      if (lote.tipo === 'COMPRA' && item.corrigeBaixaId !== null) {
        ctx.addIssue({
          code: 'custom',
          message: 'Só a entrada de acervo corrige uma baixa',
          path: ['itens', i, 'corrigeBaixaId'],
        })
      }
      const doItem = new Set<string>()
      item.codigos?.forEach((codigo, j) => {
        if (vistos.has(codigo)) {
          ctx.addIssue({
            code: 'custom',
            message: 'Código repetido neste lote',
            path: ['itens', i, 'codigos', j],
          })
        }
        doItem.add(codigo)
      })
      for (const codigo of doItem) vistos.add(codigo)
    })
  })
export type CriarLoteInput = z.infer<typeof criarLoteSchema>

export const loteResumoSchema = z.object({
  id: z.uuid(),
  numero: z.number().int(),
  tipo: tipoLoteSchema,
  data: z.string(),
  fornecedor: z.object({ id: z.uuid(), nome: z.string() }).nullable(),
  obs: z.string().nullable(),
  importado: z.boolean(),
  totalItens: z.number().int(),
  totalPecas: z.number().int(),
  totalUnidades: z.number().int(),
  custoTotal: z.number().int().nullable(),
  criadoPor: z.object({ id: z.uuid(), nome: z.string() }),
  criadoEm: z.iso.datetime(),
})
export type LoteResumo = z.infer<typeof loteResumoSchema>

export const loteSchema = loteResumoSchema.extend({
  itens: z.array(
    z.object({
      id: z.uuid(),
      ordem: z.number().int(),
      variante: varianteDoEstoqueSchema,
      rastreio: rastreioSchema,
      condicao: condicaoSchema,
      local: localRefSchema,
      qtd: z.number().int(),
      custoUnit: z.number().int().nullable(),
    }),
  ),
})
export type Lote = z.infer<typeof loteSchema>

export const ORDENACAO_LOTES = ['numero', 'data', 'criadoEm'] as const

export const listarLotesQuerySchema = listQuerySchema.extend({
  sort: z.enum(ORDENACAO_LOTES).optional(),
  tipo: tipoLoteSchema.optional(),
  fornecedorId: z.uuid().optional(),
})
export type ListarLotesQuery = z.infer<typeof listarLotesQuerySchema>
