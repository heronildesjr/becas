import type { PipeTransform } from '@nestjs/common'
import type { z } from 'zod'
import { validacao } from './erro-api'

export class ZodPipe<S extends z.ZodType> implements PipeTransform<unknown, z.output<S>> {
  constructor(private readonly schema: S) {}

  transform(valor: unknown): z.output<S> {
    const resultado = this.schema.safeParse(valor)
    if (resultado.success) return resultado.data
    throw validacao(
      'Dados inválidos',
      resultado.error.issues.map((problema) => ({
        path: problema.path.map(String).join('.'),
        message: problema.message,
      })),
    )
  }
}
