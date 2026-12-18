import { z } from 'zod'
import { booleanoDeQuerySchema, listQuerySchema } from '../comum/listagem'
import { chaveTexto, textoSchema } from '../comum/texto'
import { MAX_ESTOQUE_MINIMO } from '../estoque/alertas'
import { rastreioSchema } from './enums'

export const LIMITE_VARIANTES_POR_LOTE = 200

export const corSchema = textoSchema({
  min: 1,
  max: 40,
  vazio: 'Informe a cor',
  longo: 'A cor deve ter no máximo 40 caracteres',
})

export const gerarVariantesSchema = z
  .object({
    modeloId: z.uuid({ error: 'Escolha o modelo' }),
    tamanhoIds: z
      .array(z.uuid())
      .min(1, { error: 'Escolha pelo menos um tamanho' })
      .max(40, { error: 'No máximo 40 tamanhos' }),
    cores: z
      .array(corSchema)
      .min(1, { error: 'Adicione pelo menos uma cor' })
      .max(20, { error: 'No máximo 20 cores por vez' }),
  })
  .superRefine((dados, ctx) => {
    if (new Set(dados.tamanhoIds).size !== dados.tamanhoIds.length) {
      ctx.addIssue({ code: 'custom', message: 'Tamanho repetido', path: ['tamanhoIds'] })
    }
    const vistas = new Set<string>()
    dados.cores.forEach((cor, i) => {
      const chave = chaveTexto(cor)
      if (vistas.has(chave)) {
        ctx.addIssue({ code: 'custom', message: 'Cor repetida', path: ['cores', i] })
      }
      vistas.add(chave)
    })
    if (dados.tamanhoIds.length * dados.cores.length > LIMITE_VARIANTES_POR_LOTE) {
      ctx.addIssue({
        code: 'custom',
        message: `No máximo ${LIMITE_VARIANTES_POR_LOTE} variantes por vez`,
        path: ['cores'],
      })
    }
  })
export type GerarVariantesInput = z.infer<typeof gerarVariantesSchema>

/** RA-07: mínimo de peças aptas no acervo; nulo quer dizer "sem alerta" (D-099). */
export const estoqueMinimoSchema = z
  .number({ error: 'Informe o estoque mínimo' })
  .int({ error: 'Use um número inteiro' })
  .min(0, { error: 'O estoque mínimo não pode ser negativo' })
  .max(MAX_ESTOQUE_MINIMO, { error: `O estoque mínimo máximo é ${MAX_ESTOQUE_MINIMO}` })
  .nullable()

export const atualizarVarianteSchema = z
  .object({ cor: corSchema, ativo: z.boolean(), estoqueMinimo: estoqueMinimoSchema })
  .partial()
export type AtualizarVarianteInput = z.infer<typeof atualizarVarianteSchema>

export const varianteSchema = z.object({
  id: z.uuid(),
  cor: z.string(),
  ativo: z.boolean(),
  estoqueMinimo: z.number().int().nullable(),
  modelo: z.object({ id: z.uuid(), nome: z.string(), ativo: z.boolean() }),
  tipoPeca: z.object({
    id: z.uuid(),
    nome: z.string(),
    rastreio: rastreioSchema,
    ativo: z.boolean(),
  }),
  tamanho: z.object({ id: z.uuid(), rotulo: z.string(), ordem: z.number().int() }),
  criadoEm: z.iso.datetime(),
})
export type Variante = z.infer<typeof varianteSchema>

export const previaVariantesSchema = z.object({
  novas: z.number().int(),
  existentes: z.number().int(),
  combinacoes: z.array(z.object({ tamanhoId: z.uuid(), cor: z.string(), existe: z.boolean() })),
})
export type PreviaVariantes = z.infer<typeof previaVariantesSchema>

export const resultadoLoteSchema = z.object({
  criadas: z.number().int(),
  existentes: z.number().int(),
})
export type ResultadoLote = z.infer<typeof resultadoLoteSchema>

export const ORDENACAO_VARIANTES = ['modelo', 'tamanho', 'cor', 'criadoEm'] as const

export const listarVariantesQuerySchema = listQuerySchema.extend({
  sort: z.enum(ORDENACAO_VARIANTES).optional(),
  tipoPecaId: z.uuid().optional(),
  modeloId: z.uuid().optional(),
  tamanhoId: z.uuid().optional(),
  ativo: booleanoDeQuerySchema.optional(),
})
export type ListarVariantesQuery = z.infer<typeof listarVariantesQuerySchema>

export interface CombinacaoVariante {
  tamanhoId: string
  cor: string
  existe: boolean
}

/** Todas as combinações tamanho x cor, marcando as que já existem (pela chave da cor). */
export function combinarVariantes(
  tamanhoIds: string[],
  cores: string[],
  existentes: { tamanhoId: string; corChave: string }[],
): CombinacaoVariante[] {
  const jaExistem = new Set(existentes.map((e) => `${e.tamanhoId}|${e.corChave}`))
  return tamanhoIds.flatMap((tamanhoId) =>
    cores.map((cor) => ({
      tamanhoId,
      cor,
      existe: jaExistem.has(`${tamanhoId}|${chaveTexto(cor)}`),
    })),
  )
}

/** "Beca tradicional de cetim · M · Preto" */
export function rotuloVariante(v: { modelo: string; tamanho: string; cor: string }): string {
  return `${v.modelo} · ${v.tamanho} · ${v.cor}`
}
