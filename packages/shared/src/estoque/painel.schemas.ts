import { z } from 'zod'
import { localRefSchema } from '../almoxarifado/unidade.schemas'
import { motivoBaixaSchema, statusUnidadeSchema } from '../almoxarifado/enums'
import { condicaoSchema } from '../catalogo/enums'

/**
 * Contratos do painel de estoque (§5.2 do plano da F3, CONTEXT §3.1, D-101). Todo bloco traz o
 * período e a amostra escritos. Percentuais vêm em pontos percentuais (97,5 e não 0,975), no
 * formato que o `gerarCsv` espera.
 */

export const BLOCOS_PAINEL = [
  'condicao',
  'envelhecimento',
  'tamanhos',
  'valor',
  'paradas',
  'fila',
  'acuracidade',
  'perdas',
] as const
export const blocoPainelSchema = z.enum(BLOCOS_PAINEL, { error: 'Bloco inválido' })
export type BlocoPainel = z.infer<typeof blocoPainelSchema>

export const ROTULO_BLOCO_PAINEL: Record<BlocoPainel, string> = {
  condicao: 'Distribuição por condição',
  envelhecimento: 'Envelhecimento do acervo',
  tamanhos: 'Curva de tamanhos',
  valor: 'Valor do acervo',
  paradas: 'Peças paradas',
  fila: 'Fila de higienização e manutenção',
  acuracidade: 'Acuracidade de inventário',
  perdas: 'Perdas e baixas',
}

/** Blocos que aceitam `?meses=` e o padrão de cada um. */
export const MESES_PADRAO_BLOCO = {
  paradas: 6,
  acuracidade: 12,
  perdas: 12,
} as const satisfies Partial<Record<BlocoPainel, number>>
export const MIN_MESES_PAINEL = 1
export const MAX_MESES_PAINEL = 36

export const painelQuerySchema = z.object({
  meses: z.coerce
    .number({ error: 'Informe os meses' })
    .int({ error: 'Use um número inteiro de meses' })
    .min(MIN_MESES_PAINEL, { error: `Use de ${MIN_MESES_PAINEL} a ${MAX_MESES_PAINEL} meses` })
    .max(MAX_MESES_PAINEL, { error: `Use de ${MIN_MESES_PAINEL} a ${MAX_MESES_PAINEL} meses` })
    .optional(),
})
export type PainelQuery = z.infer<typeof painelQuerySchema>

/** Período em `YYYY-MM-DD`; nulo nos blocos que são o estado de agora. */
export const periodoSchema = z.object({ de: z.string(), ate: z.string() }).nullable()

/** Tamanho da amostra: quantas peças e o que elas são ("312 peças no acervo"). */
export const amostraSchema = z.object({ pecas: z.number().int(), descricao: z.string() })

const blocoBase = { periodo: periodoSchema, amostra: amostraSchema }

const refSchema = z.object({ id: z.uuid(), nome: z.string() })
const porCondicaoSchema = z.record(condicaoSchema, z.number().int())

/** Uma linha por tipo de peça; unidades vivas mais `saldo` mais `saldo_fora`. */
export const blocoCondicaoSchema = z.object({
  ...blocoBase,
  linhas: z.array(
    z.object({ tipoPeca: refSchema, porCondicao: porCondicaoSchema, total: z.number().int() }),
  ),
  totais: porCondicaoSchema,
})
export type BlocoCondicao = z.infer<typeof blocoCondicaoSchema>

/** Por lote e modelo: estado atual das unidades vivas, sem série histórica. */
export const blocoEnvelhecimentoSchema = z.object({
  ...blocoBase,
  linhas: z.array(
    z.object({
      lote: z.object({ id: z.uuid(), numero: z.number().int(), data: z.string() }),
      modelo: refSchema,
      idadeMeses: z.number().int(),
      unidades: z.number().int(),
      porCondicao: porCondicaoSchema,
      usosMedios: z.number(),
    }),
  ),
})
export type BlocoEnvelhecimento = z.infer<typeof blocoEnvelhecimentoSchema>

/** Tipos com grade de mais de um tamanho: aptas no acervo por tamanho e a parcela do tipo. */
export const blocoTamanhosSchema = z.object({
  ...blocoBase,
  tipos: z.array(
    z.object({
      tipoPeca: refSchema,
      total: z.number().int(),
      tamanhos: z.array(
        z.object({
          tamanho: z.object({ id: z.uuid(), rotulo: z.string() }),
          aptas: z.number().int(),
          /** Pontos percentuais do total do tipo. */
          parcela: z.number(),
        }),
      ),
    }),
  ),
})
export type BlocoTamanhos = z.infer<typeof blocoTamanhosSchema>

/** Só A e M. Peças por quantidade a custo médio ponderado das entradas da variante. */
export const blocoValorSchema = z.object({
  ...blocoBase,
  linhas: z.array(
    z.object({
      tipoPeca: refSchema,
      condicao: condicaoSchema,
      pecas: z.number().int(),
      centavos: z.number().int(),
      /** Peças da linha sem custo conhecido: zero e desconhecido não são a mesma coisa. */
      pecasSemCusto: z.number().int(),
    }),
  ),
  totalCentavos: z.number().int(),
  /** Peças sem custo conhecido: ficam fora da soma. */
  pecasSemCusto: z.number().int(),
})
export type BlocoValor = z.infer<typeof blocoValorSchema>

/** Unidades disponíveis sem movimento desde o corte; variantes com saldo e sem saída desde o corte. */
export const blocoParadasSchema = z.object({
  ...blocoBase,
  meses: z.number().int(),
  unidades: z.array(
    z.object({
      id: z.uuid(),
      codigo: z.string(),
      rotulo: z.string(),
      local: localRefSchema.nullable(),
      ultimoMovimentoEm: z.iso.datetime(),
    }),
  ),
  saldos: z.array(
    z.object({
      variante: z.object({ id: z.uuid(), rotulo: z.string() }),
      qtd: z.number().int(),
      ultimaSaidaEm: z.iso.datetime().nullable(),
    }),
  ),
})
export type BlocoParadas = z.infer<typeof blocoParadasSchema>

export const FAIXAS_FILA = ['0-2', '3-7', '8-30', '31+'] as const
export const faixaFilaSchema = z.enum(FAIXAS_FILA)
export type FaixaFila = z.infer<typeof faixaFilaSchema>

export const ROTULO_FAIXA_FILA: Record<FaixaFila, string> = {
  '0-2': '0 a 2 dias',
  '3-7': '3 a 7 dias',
  '8-30': '8 a 30 dias',
  '31+': 'Mais de 30 dias',
}

/** A faixa de dias desde o movimento que levou a peça ao status. */
export function faixaDaFila(dias: number): FaixaFila {
  if (dias <= 2) return '0-2'
  if (dias <= 7) return '3-7'
  if (dias <= 30) return '8-30'
  return '31+'
}

export const STATUS_DA_FILA = ['HIGIENIZACAO', 'MANUTENCAO'] as const

/** Unidades em higienização e manutenção por faixa; peças por quantidade só com a quantidade. */
export const blocoFilaSchema = z.object({
  ...blocoBase,
  faixas: z.array(
    z.object({
      faixa: faixaFilaSchema,
      higienizacao: z.number().int(),
      manutencao: z.number().int(),
    }),
  ),
  unidades: z.array(
    z.object({
      id: z.uuid(),
      codigo: z.string(),
      rotulo: z.string(),
      status: statusUnidadeSchema,
      dias: z.number().int(),
    }),
  ),
  pecasPorQuantidade: z.object({ higienizacao: z.number().int(), manutencao: z.number().int() }),
})
export type BlocoFila = z.infer<typeof blocoFilaSchema>

const acuracidadeParcialSchema = z.object({
  itens: z.number().int(),
  divergentes: z.number().int(),
  /** Pontos percentuais: `100 x (1 - Σ |divergência| / max(Σ qtd sistema, 1))`. */
  acuracidade: z.number(),
})

/** Por contagem aprovada no período; quebra por local raiz e por tipo. */
export const blocoAcuracidadeSchema = z.object({
  ...blocoBase,
  contagens: z.array(
    acuracidadeParcialSchema.extend({
      contagem: z.object({ id: z.uuid(), numero: z.number().int(), aprovadaEm: z.iso.datetime() }),
      estaveis: z.number().int(),
      porLocal: z.array(acuracidadeParcialSchema.extend({ local: localRefSchema })),
      porTipo: z.array(acuracidadeParcialSchema.extend({ tipoPeca: refSchema })),
    }),
  ),
})
export type BlocoAcuracidade = z.infer<typeof blocoAcuracidadeSchema>

/** Origem da perda: baixa por motivo, extravio ou falta de inventário. */
export const ORIGENS_PERDA = ['BAIXA', 'EXTRAVIO', 'FALTA_INVENTARIO'] as const
export const origemPerdaSchema = z.enum(ORIGENS_PERDA)
export type OrigemPerda = z.infer<typeof origemPerdaSchema>

export const ROTULO_ORIGEM_PERDA: Record<OrigemPerda, string> = {
  BAIXA: 'Baixa',
  EXTRAVIO: 'Extravio',
  FALTA_INVENTARIO: 'Falta de inventário',
}

/** Por modelo e origem; `custo` ausente para o atendente. */
export const blocoPerdasSchema = z.object({
  ...blocoBase,
  linhas: z.array(
    z.object({
      modelo: refSchema,
      origem: origemPerdaSchema,
      /** Só em `BAIXA`. */
      motivoBaixa: motivoBaixaSchema.nullable(),
      qtd: z.number().int(),
      custo: z.number().int().nullable().optional(),
    }),
  ),
})
export type BlocoPerdas = z.infer<typeof blocoPerdasSchema>

export const SCHEMA_DO_BLOCO = {
  condicao: blocoCondicaoSchema,
  envelhecimento: blocoEnvelhecimentoSchema,
  tamanhos: blocoTamanhosSchema,
  valor: blocoValorSchema,
  paradas: blocoParadasSchema,
  fila: blocoFilaSchema,
  acuracidade: blocoAcuracidadeSchema,
  perdas: blocoPerdasSchema,
} as const satisfies Record<BlocoPainel, z.ZodType>

export type DadosDoBloco<B extends BlocoPainel> = z.infer<(typeof SCHEMA_DO_BLOCO)[B]>

/** Os números da linha de cartões do painel e do Início (`GET /api/estoque/painel/resumo`). */
export const resumoEstoqueSchema = z.object({
  /** Variantes com mínimo e aptas no acervo abaixo dele. */
  abaixoDoMinimo: z.number().int(),
  reavaliacoesPendentes: z.number().int(),
  /** Peças em higienização e em manutenção (unidades e por quantidade). */
  presos: z.object({ higienizacao: z.number().int(), manutencao: z.number().int() }),
  contagensAbertas: z.number().int(),
  /** Peças no acervo (sem extraviadas e baixadas). */
  pecas: z.number().int(),
  /** Soma do custo do acervo; ausente para o atendente. */
  valorAcervo: z.number().int().optional(),
  /** Peças sem custo conhecido, fora da soma; ausente para o atendente. */
  pecasSemCusto: z.number().int().optional(),
})
export type ResumoEstoque = z.infer<typeof resumoEstoqueSchema>
