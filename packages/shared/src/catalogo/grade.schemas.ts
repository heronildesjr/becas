import { z } from 'zod'
import { booleanoDeQuerySchema, listQuerySchema } from '../comum/listagem'
import { chaveTexto, textoSchema } from '../comum/texto'

const medidaSchema = z
  .number({ error: 'Informe um número' })
  .int({ error: 'Use centímetros inteiros' })
  .min(1, { error: 'A medida deve ser de pelo menos 1 cm' })
  .max(300, { error: 'A medida deve ser de no máximo 300 cm' })
  .nullable()

export const tamanhoEntradaSchema = z
  .object({
    id: z.uuid().optional(),
    rotulo: textoSchema({
      min: 1,
      max: 12,
      vazio: 'Informe o rótulo do tamanho',
      longo: 'O rótulo deve ter no máximo 12 caracteres',
    }),
    medidaMin: medidaSchema,
    medidaMax: medidaSchema,
  })
  .refine((t) => t.medidaMin === null || t.medidaMax === null || t.medidaMax >= t.medidaMin, {
    error: 'A medida máxima não pode ser menor que a mínima',
    path: ['medidaMax'],
  })
export type TamanhoEntrada = z.infer<typeof tamanhoEntradaSchema>

const nomeGradeSchema = textoSchema({
  min: 2,
  max: 60,
  vazio: 'Informe o nome da grade',
  longo: 'O nome deve ter no máximo 60 caracteres',
})

const listaTamanhosSchema = z
  .array(tamanhoEntradaSchema)
  .min(1, { error: 'Adicione pelo menos um tamanho' })
  .max(40, { error: 'No máximo 40 tamanhos por grade' })

function rotulosRepetidos(tamanhos: { rotulo: string }[], ctx: z.RefinementCtx): void {
  const vistos = new Set<string>()
  tamanhos.forEach((t, i) => {
    const chave = chaveTexto(t.rotulo)
    if (vistos.has(chave)) {
      ctx.addIssue({ code: 'custom', message: 'Rótulo repetido', path: [i, 'rotulo'] })
    }
    vistos.add(chave)
  })
}

export const criarGradeSchema = z.object({
  nome: nomeGradeSchema,
  tamanhos: listaTamanhosSchema.superRefine(rotulosRepetidos),
})
export type CriarGradeInput = z.infer<typeof criarGradeSchema>

export const atualizarGradeSchema = z.object({
  nome: nomeGradeSchema.optional(),
  ativo: z.boolean().optional(),
  tamanhos: listaTamanhosSchema.superRefine(rotulosRepetidos).optional(),
})
export type AtualizarGradeInput = z.infer<typeof atualizarGradeSchema>

export const gradeSchema = z.object({
  id: z.uuid(),
  nome: z.string(),
  ativo: z.boolean(),
  tamanhos: z.array(
    z.object({
      id: z.uuid(),
      rotulo: z.string(),
      ordem: z.number().int(),
      medidaMin: z.number().int().nullable(),
      medidaMax: z.number().int().nullable(),
      totalVariantes: z.number().int(),
    }),
  ),
  totalTipos: z.number().int(),
  criadoEm: z.iso.datetime(),
})
export type Grade = z.infer<typeof gradeSchema>

export const ORDENACAO_GRADES = ['nome', 'criadoEm'] as const

export const listarGradesQuerySchema = listQuerySchema.extend({
  sort: z.enum(ORDENACAO_GRADES).optional(),
  ativo: booleanoDeQuerySchema.optional(),
})
export type ListarGradesQuery = z.infer<typeof listarGradesQuerySchema>

/** Índices dos `tamanhoIds` que não pertencem à grade. */
export function tamanhosForaDaGrade(tamanhoIds: string[], idsDaGrade: string[]): number[] {
  const validos = new Set(idsDaGrade)
  const fora: number[] = []
  tamanhoIds.forEach((id, i) => {
    if (!validos.has(id)) fora.push(i)
  })
  return fora
}
