import { z } from 'zod'
import { ZodPipe } from './zod.pipe'

export const idSchema = z.uuid({ error: 'Identificador inválido' })

/** Valida o parâmetro `:id` da rota. */
export const IdPipe = new ZodPipe(idSchema)
