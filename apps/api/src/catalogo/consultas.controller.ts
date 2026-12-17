import { Controller, Get, Query } from '@nestjs/common'
import {
  buscaCatalogoQuerySchema,
  coresQuerySchema,
  type BuscaCatalogo,
  type Cores,
  type ResumoCatalogo,
} from '@becas/shared'
import type { z } from 'zod'
import { ZodPipe } from '../comum/zod.pipe'
import { ConsultasService } from './consultas.service'

@Controller('catalogo')
export class ConsultasController {
  constructor(private readonly consultas: ConsultasService) {}

  @Get('resumo')
  resumo(): Promise<ResumoCatalogo> {
    return this.consultas.resumo()
  }

  @Get('busca')
  buscar(
    @Query(new ZodPipe(buscaCatalogoQuerySchema)) query: z.output<typeof buscaCatalogoQuerySchema>,
  ): Promise<BuscaCatalogo> {
    return this.consultas.buscar(query.q)
  }

  @Get('cores')
  cores(
    @Query(new ZodPipe(coresQuerySchema)) query: z.output<typeof coresQuerySchema>,
  ): Promise<Cores> {
    return this.consultas.cores(query.q)
  }
}
