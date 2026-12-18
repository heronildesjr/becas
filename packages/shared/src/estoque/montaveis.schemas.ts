import { z } from 'zod'
import { dataSchema, hojeNoFuso } from '../comum/data'
import { diferencaEmDias } from '../disponibilidade/periodo'
import { LIMITES_RESERVA } from '../disponibilidade/schemas'
import type { MontaveisPorCor, Patamar, ResultadoRecorte } from './montaveis'

/** Contrato de `GET /api/estoque/montaveis` (§4.4 do plano da F3). */

const gargaloSchema = z.object({ itemId: z.string(), rotulo: z.string() })

export const patamarSchema = z.object({
  liberam: z.number().int(),
  pecas: z.array(
    z.object({
      itemId: z.string(),
      rotulo: z.string(),
      tamanhoId: z.string().nullable(),
      tamanho: z.string().nullable(),
      cor: z.string().nullable(),
      qtd: z.number().int(),
    }),
  ),
})

export const resultadoRecorteSchema = z.object({
  total: z.number().int(),
  gargalos: z.array(gargaloSchema),
  itens: z.array(
    z.object({
      itemId: z.string(),
      rotulo: z.string(),
      obrigatorio: z.boolean(),
      qtdPorKit: z.number().int(),
      aptas: z.number().int(),
      kits: z.number().int(),
      sobra: z.number().int(),
      porTamanho: z.array(
        z.object({
          tamanhoId: z.string(),
          rotulo: z.string(),
          aptas: z.number().int(),
          kits: z.number().int(),
        }),
      ),
    }),
  ),
  porTamanho: z.array(
    z.object({
      itemId: z.string(),
      rotulo: z.string(),
      tamanhos: z.array(
        z.object({
          tamanhoId: z.string(),
          rotulo: z.string(),
          total: z.number().int(),
          gargalos: z.array(gargaloSchema.extend({ tamanho: z.string().nullable() })),
          proximo: patamarSchema.nullable(),
        }),
      ),
    }),
  ),
  proximo: patamarSchema.nullable(),
})

export const montaveisPorCorSchema = z.object({
  cor: z.string().nullable(),
  recortes: z.object({
    AGORA: resultadoRecorteSchema,
    ACERVO: resultadoRecorteSchema,
    /** Só com `?data=` (F5): as peças livres naquele dia, descontadas as reservas. */
    DATA: resultadoRecorteSchema.optional(),
  }),
})

export const montaveisDoKitSchema = z.object({
  kit: z.object({ id: z.uuid(), nome: z.string() }),
  /** Por cor de turma; a primeira é a de maior total no acervo. */
  cores: z.array(montaveisPorCorSchema),
  geradoEm: z.iso.datetime(),
  /** Peças contadas no cálculo (todas as linhas de estoque dos tipos do kit). */
  amostra: z.object({ pecas: z.number().int() }),
})
export type MontaveisDoKit = z.infer<typeof montaveisDoKitSchema>

export const montaveisRespostaSchema = z.object({ data: z.array(montaveisDoKitSchema) })
export type MontaveisResposta = z.infer<typeof montaveisRespostaSchema>

export const montaveisQuerySchema = z.object({
  kitId: z.uuid({ error: 'Kit inválido' }).optional(),
  cor: z.string().trim().max(40, { error: 'A cor deve ter no máximo 40 caracteres' }).optional(),
  /** Recorte "disponível em uma data" (F5): de hoje até a antecedência máxima de reserva. */
  data: dataSchema
    .refine((d) => diferencaEmDias(hojeNoFuso(), d) >= 0, {
      error: 'A data não pode ser antes de hoje',
    })
    .refine((d) => diferencaEmDias(hojeNoFuso(), d) <= LIMITES_RESERVA.antecedenciaMaximaDias, {
      error: `A data pode ser no máximo ${LIMITES_RESERVA.antecedenciaMaximaDias} dias à frente`,
    })
    .optional(),
})
export type MontaveisQuery = z.infer<typeof montaveisQuerySchema>

// O schema e as interfaces do cálculo descrevem o mesmo formato: se um mudar, o typecheck acusa.
type Igual<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false
const conferirFormato: [
  Igual<z.infer<typeof patamarSchema>, Patamar>,
  Igual<z.infer<typeof resultadoRecorteSchema>, ResultadoRecorte>,
  Igual<z.infer<typeof montaveisPorCorSchema>, MontaveisPorCor>,
] = [true, true, true]
void conferirFormato
