import { z } from 'zod'
import { textoSchema } from '../comum/texto'
import { tipoLocalSchema } from './enums'

const nomeLocalSchema = textoSchema({
  min: 1,
  max: 60,
  vazio: 'Informe o nome do local',
  longo: 'O nome deve ter no máximo 60 caracteres',
})

export const criarLocalSchema = z.object({
  paiId: z.uuid({ error: 'Local de origem inválido' }).nullable(),
  nome: nomeLocalSchema,
  tipo: tipoLocalSchema,
})
export type CriarLocalInput = z.infer<typeof criarLocalSchema>

export const atualizarLocalSchema = z
  .object({
    nome: nomeLocalSchema,
    tipo: tipoLocalSchema,
    paiId: z.uuid({ error: 'Local de origem inválido' }).nullable(),
    ativo: z.boolean(),
  })
  .partial()
export type AtualizarLocalInput = z.infer<typeof atualizarLocalSchema>

export const localSchema = z.object({
  id: z.uuid(),
  paiId: z.uuid().nullable(),
  nome: z.string(),
  tipo: tipoLocalSchema,
  ativo: z.boolean(),
  /** Ativo de verdade: ele e todos os ancestrais estão ativos. */
  ativoEfetivo: z.boolean(),
  caminho: z.array(z.string()),
  nivel: z.number().int(),
  /** Unidades que estão no próprio local (o ramo é somado no cliente). */
  unidades: z.number().int(),
  /** Peças por quantidade que estão no próprio local. */
  pecas: z.number().int(),
  criadoEm: z.iso.datetime(),
})
export type Local = z.infer<typeof localSchema>

/** A árvore inteira, sem paginação. */
export const locaisSchema = z.object({ data: z.array(localSchema) })
export type Locais = z.infer<typeof locaisSchema>
