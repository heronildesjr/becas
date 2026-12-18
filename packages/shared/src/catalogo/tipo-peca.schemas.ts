import { z } from 'zod'
import type { DetalheErro } from '../comum/erro'
import { booleanoDeQuerySchema, listQuerySchema } from '../comum/listagem'
import { textoSchema } from '../comum/texto'
import { condicaoMinimaSchema, rastreioSchema, type Rastreio } from './enums'

export const LIMIARES_PADRAO: readonly number[] = [10, 25]
export const PREP_DIAS_PADRAO = 1
export const HIGIENIZACAO_DIAS_PADRAO = 2

/** Regras entre rastreio e limiares; reusada pelo service depois de mesclar com o estado atual. */
export function regrasTipoPeca(dados: {
  rastreio: Rastreio
  limiaresReavaliacao: number[]
}): DetalheErro[] {
  const erros: DetalheErro[] = []
  const { rastreio, limiaresReavaliacao: limiares } = dados
  const crescente = limiares.every((v, i) => i === 0 || v > (limiares[i - 1] ?? 0))
  if (!crescente) {
    erros.push({
      path: 'limiaresReavaliacao',
      message: 'Os limiares devem estar em ordem crescente, sem repetição',
    })
  }
  if (rastreio === 'QUANTIDADE' && limiares.length > 0) {
    erros.push({
      path: 'limiaresReavaliacao',
      message: 'Tipos por quantidade não têm contador de usos',
    })
  }
  return erros
}

function aplicarRegras(
  dados: { rastreio?: Rastreio; limiaresReavaliacao?: number[] },
  ctx: z.RefinementCtx,
): void {
  if (dados.rastreio === undefined || dados.limiaresReavaliacao === undefined) return
  for (const erro of regrasTipoPeca({
    rastreio: dados.rastreio,
    limiaresReavaliacao: dados.limiaresReavaliacao,
  })) {
    ctx.addIssue({ code: 'custom', message: erro.message, path: [erro.path] })
  }
}

const camposTipoPeca = {
  nome: textoSchema({
    min: 2,
    max: 60,
    vazio: 'Informe o nome do tipo de peça',
    longo: 'O nome deve ter no máximo 60 caracteres',
  }),
  rastreio: rastreioSchema,
  gradeId: z.uuid({ error: 'Escolha a grade' }),
  condicaoMinLocacao: condicaoMinimaSchema,
  limiaresReavaliacao: z
    .array(
      z
        .number({ error: 'Use apenas números' })
        .int({ error: 'Use números inteiros' })
        .min(1, { error: 'Os limiares devem ser positivos' })
        .max(999, { error: 'Os limiares devem ser de no máximo 999' }),
    )
    .max(5, { error: 'No máximo 5 limiares' }),
  prepDias: z
    .number({ error: 'Informe os dias de preparação' })
    .int({ error: 'Use um número inteiro de dias' })
    .min(0, { error: 'Mínimo de 0 dias' })
    .max(30, { error: 'Máximo de 30 dias' }),
  higienizacaoDias: z
    .number({ error: 'Informe os dias de higienização' })
    .int({ error: 'Use um número inteiro de dias' })
    .min(0, { error: 'Mínimo de 0 dias' })
    .max(60, { error: 'Máximo de 60 dias' }),
}

export const criarTipoPecaSchema = z.object(camposTipoPeca).superRefine(aplicarRegras)
export type CriarTipoPecaInput = z.infer<typeof criarTipoPecaSchema>

/** Sem o refine entre campos: o service mescla com o estado atual e chama `regrasTipoPeca`. */
export const atualizarTipoPecaSchema = z.object({ ...camposTipoPeca, ativo: z.boolean() }).partial()
export type AtualizarTipoPecaInput = z.infer<typeof atualizarTipoPecaSchema>

export const tipoPecaSchema = z.object({
  id: z.uuid(),
  nome: z.string(),
  rastreio: rastreioSchema,
  gradeId: z.uuid(),
  grade: z.object({ id: z.uuid(), nome: z.string(), ativo: z.boolean() }),
  condicaoMinLocacao: condicaoMinimaSchema,
  limiaresReavaliacao: z.array(z.number().int()),
  prepDias: z.number().int(),
  higienizacaoDias: z.number().int(),
  ativo: z.boolean(),
  totalModelos: z.number().int(),
  totalVariantes: z.number().int(),
  /** Algum movimento já existe para as variantes do tipo: o rastreio não muda mais. */
  /** O tipo já teve movimento no almoxarifado (entrada ou qualquer outro). Com isso o rastreio fica travado. */
  temEstoque: z.boolean(),
  criadoEm: z.iso.datetime(),
})
export type TipoPeca = z.infer<typeof tipoPecaSchema>

export const ORDENACAO_TIPOS_PECA = ['nome', 'rastreio', 'criadoEm'] as const

export const listarTiposPecaQuerySchema = listQuerySchema.extend({
  sort: z.enum(ORDENACAO_TIPOS_PECA).optional(),
  rastreio: rastreioSchema.optional(),
  gradeId: z.uuid().optional(),
  ativo: booleanoDeQuerySchema.optional(),
})
export type ListarTiposPecaQuery = z.infer<typeof listarTiposPecaQuerySchema>
