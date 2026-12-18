import { z } from 'zod'
import type { DetalheErro } from '../comum/erro'
import { booleanoDeQuerySchema, listQuerySchema } from '../comum/listagem'
import { textoOpcionalSchema, textoSchema } from '../comum/texto'
import { condicaoMinimaSchema, rastreioSchema, regraCorSchema, condicaoSchema } from './enums'

export const kitItemEntradaSchema = z.object({
  tipoPecaId: z.uuid({ error: 'Escolha o tipo de peça' }),
  modeloId: z.uuid().nullable(),
  qtd: z
    .number({ error: 'Informe a quantidade' })
    .int({ error: 'Use um número inteiro' })
    .min(1, { error: 'A quantidade mínima é 1' })
    .max(20, { error: 'A quantidade máxima é 20' }),
  obrigatorio: z.boolean(),
  regraCor: regraCorSchema,
  /** D-097: só em `FIXA`; vazio ou ausente aceita qualquer cor. */
  corFixa: textoOpcionalSchema(40, 'A cor deve ter no máximo 40 caracteres')
    .optional()
    .transform((cor) => cor ?? null),
  condicaoMin: condicaoMinimaSchema.nullable(),
})
export type KitItemEntrada = z.infer<typeof kitItemEntradaSchema>

/** Regras da lista de itens do kit que não dependem do banco. */
export function problemasDosItensDoKit(
  itens: {
    tipoPecaId: string
    modeloId: string | null
    obrigatorio: boolean
    regraCor?: 'FIXA' | 'POR_TURMA'
    corFixa?: string | null
  }[],
): DetalheErro[] {
  const erros: DetalheErro[] = []
  if (itens.length > 0 && !itens.some((i) => i.obrigatorio)) {
    erros.push({ path: 'itens', message: 'O kit precisa de pelo menos um item obrigatório' })
  }
  const tiposComGenerico = new Set(
    itens.filter((i) => i.modeloId === null).map((i) => i.tipoPecaId),
  )
  const pares = new Set<string>()
  itens.forEach((item, indice) => {
    const par = `${item.tipoPecaId}|${item.modeloId ?? ''}`
    if (pares.has(par)) {
      erros.push({
        path: `itens.${indice}.modeloId`,
        message: 'Item repetido: junte em um só e aumente a quantidade',
      })
    } else if (item.modeloId !== null && tiposComGenerico.has(item.tipoPecaId)) {
      erros.push({
        path: `itens.${indice}.modeloId`,
        message: 'Este tipo de peça já tem um item com qualquer modelo',
      })
    }
    pares.add(par)
    if (item.regraCor === 'POR_TURMA' && item.corFixa !== undefined && item.corFixa !== null) {
      erros.push({
        path: `itens.${indice}.corFixa`,
        message: 'Cor fixa só vale para item de cor fixa',
      })
    }
  })
  return erros
}

function aplicarProblemas(
  dados: { itens?: Parameters<typeof problemasDosItensDoKit>[0] },
  ctx: z.RefinementCtx,
): void {
  if (!dados.itens) return
  for (const erro of problemasDosItensDoKit(dados.itens)) {
    ctx.addIssue({ code: 'custom', message: erro.message, path: erro.path.split('.').map(caminho) })
  }
}

function caminho(parte: string): string | number {
  return /^\d+$/.test(parte) ? Number(parte) : parte
}

const nomeKitSchema = textoSchema({
  min: 2,
  max: 80,
  vazio: 'Informe o nome do kit',
  longo: 'O nome deve ter no máximo 80 caracteres',
})
const descricaoKitSchema = textoOpcionalSchema(500, 'A descrição deve ter no máximo 500 caracteres')
const itensSchema = z
  .array(kitItemEntradaSchema)
  .min(1, { error: 'Adicione pelo menos um item' })
  .max(20, { error: 'No máximo 20 itens por kit' })

export const criarKitSchema = z
  .object({ nome: nomeKitSchema, descricao: descricaoKitSchema, itens: itensSchema })
  .superRefine(aplicarProblemas)
export type CriarKitInput = z.infer<typeof criarKitSchema>

export const atualizarKitSchema = z
  .object({
    nome: nomeKitSchema,
    descricao: descricaoKitSchema,
    ativo: z.boolean(),
    itens: itensSchema,
  })
  .partial()
  .superRefine(aplicarProblemas)
export type AtualizarKitInput = z.infer<typeof atualizarKitSchema>

export const kitSchema = z.object({
  id: z.uuid(),
  nome: z.string(),
  descricao: z.string().nullable(),
  ativo: z.boolean(),
  itens: z.array(
    z.object({
      id: z.uuid(),
      ordem: z.number().int(),
      tipoPeca: z.object({
        id: z.uuid(),
        nome: z.string(),
        rastreio: rastreioSchema,
        ativo: z.boolean(),
        condicaoMinLocacao: condicaoSchema,
      }),
      modelo: z.object({ id: z.uuid(), nome: z.string(), ativo: z.boolean() }).nullable(),
      qtd: z.number().int(),
      obrigatorio: z.boolean(),
      regraCor: regraCorSchema,
      /** Cor exigida no item `FIXA`; nula aceita qualquer cor. */
      corFixa: z.string().nullable(),
      condicaoMin: condicaoSchema.nullable(),
    }),
  ),
  criadoEm: z.iso.datetime(),
  atualizadoEm: z.iso.datetime(),
})
export type Kit = z.infer<typeof kitSchema>

export const ORDENACAO_KITS = ['nome', 'criadoEm'] as const

export const listarKitsQuerySchema = listQuerySchema.extend({
  sort: z.enum(ORDENACAO_KITS).optional(),
  ativo: booleanoDeQuerySchema.optional(),
})
export type ListarKitsQuery = z.infer<typeof listarKitsQuerySchema>
