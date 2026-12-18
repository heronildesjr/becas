import { z } from 'zod'
import { condicaoMinimaSchema, condicaoSchema } from '../catalogo/enums'
import { dataSchema, hojeNoFuso } from '../comum/data'
import { diferencaEmDias } from './periodo'

/** Limites das datas de uma reserva (D-131). */
export const LIMITES_RESERVA = {
  /** A retirada pode ser marcada até este número de dias à frente. */
  antecedenciaMaximaDias: 730,
  /** Da retirada à devolução, no máximo. */
  duracaoMaximaDias: 90,
  /** Validade padrão do hold do carrinho (RN-05). */
  holdMinutosPadrao: 15,
} as const

interface DatasDaReserva {
  retirada: string
  devolucao: string
}

/** Regras de datas comuns à consulta e à reserva. `hoje` vem de fora para o teste fixar o dia. */
export function problemasDasDatas(
  { retirada, devolucao }: DatasDaReserva,
  hoje: string = hojeNoFuso(),
): { path: 'retirada' | 'devolucao'; message: string }[] {
  const problemas: { path: 'retirada' | 'devolucao'; message: string }[] = []
  if (diferencaEmDias(hoje, retirada) < 0) {
    problemas.push({ path: 'retirada', message: 'A retirada não pode ser antes de hoje' })
  } else if (diferencaEmDias(hoje, retirada) > LIMITES_RESERVA.antecedenciaMaximaDias) {
    problemas.push({
      path: 'retirada',
      message: `A retirada pode ser marcada até ${LIMITES_RESERVA.antecedenciaMaximaDias} dias à frente`,
    })
  }
  const duracao = diferencaEmDias(retirada, devolucao)
  if (duracao < 0) {
    problemas.push({ path: 'devolucao', message: 'A devolução não pode ser antes da retirada' })
  } else if (duracao > LIMITES_RESERVA.duracaoMaximaDias) {
    problemas.push({
      path: 'devolucao',
      message: `A devolução pode ser no máximo ${LIMITES_RESERVA.duracaoMaximaDias} dias depois da retirada`,
    })
  }
  return problemas
}

/** Query de `GET /api/disponibilidade`. */
export const consultaDisponibilidadeSchema = z
  .object({
    varianteId: z.uuid({ error: 'Variante inválida' }),
    retirada: dataSchema,
    devolucao: dataSchema,
    condicaoMinima: condicaoMinimaSchema.optional(),
  })
  .superRefine((valor, ctx) => {
    for (const p of problemasDasDatas(valor)) {
      ctx.addIssue({ code: 'custom', path: [p.path], message: p.message })
    }
  })
export type ConsultaDisponibilidade = z.infer<typeof consultaDisponibilidadeSchema>

export const disponibilidadeRespostaSchema = z.object({
  variante: z.object({ id: z.uuid(), rotulo: z.string(), ativa: z.boolean() }),
  condicaoMinima: condicaoSchema,
  periodo: z.object({
    retirada: z.string(),
    devolucao: z.string(),
    inicio: z.string(),
    fim: z.string(),
  }),
  capacidade: z.number().int(),
  livre: z.number().int(),
  dias: z.array(z.object({ data: z.string(), livre: z.number().int() })),
})
export type DisponibilidadeResposta = z.infer<typeof disponibilidadeRespostaSchema>

/** Um item a reservar (entrada do `DisponibilidadeService.reservar`). */
export const itemReservaSchema = z
  .object({
    varianteId: z.uuid({ error: 'Variante inválida' }),
    qtd: z
      .number({ error: 'Informe a quantidade' })
      .int({ error: 'A quantidade deve ser um número inteiro' })
      .min(1, { error: 'A quantidade deve ser pelo menos 1' })
      .max(10_000, { error: 'Quantidade grande demais' }),
    retirada: dataSchema,
    devolucao: dataSchema,
    condicaoMinima: condicaoMinimaSchema.optional(),
  })
  .superRefine((valor, ctx) => {
    for (const p of problemasDasDatas(valor)) {
      ctx.addIssue({ code: 'custom', path: [p.path], message: p.message })
    }
  })
export type ItemReserva = z.infer<typeof itemReservaSchema>

export const itensReservaSchema = z
  .array(itemReservaSchema)
  .min(1, { error: 'Informe pelo menos um item' })
  .max(100, { error: 'No máximo 100 itens por reserva' })
