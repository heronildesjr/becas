import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common'
import {
  ESCRITA_CATALOGO,
  atualizarModeloSchema,
  criarModeloSchema,
  listarModelosQuerySchema,
  type AtualizarModeloInput,
  type CriarModeloInput,
  type ListarModelosQuery,
  type Modelo,
  type Paginado,
} from '@becas/shared'
import { Papeis } from '../auth/decorators/papeis.decorator'
import { IdPipe } from '../comum/id.pipe'
import { ZodPipe } from '../comum/zod.pipe'
import { ModelosService } from './modelos.service'

@Controller('catalogo/modelos')
export class ModelosController {
  constructor(private readonly modelos: ModelosService) {}

  @Get()
  listar(
    @Query(new ZodPipe(listarModelosQuerySchema)) query: ListarModelosQuery,
  ): Promise<Paginado<Modelo>> {
    return this.modelos.listar(query)
  }

  @Get(':id')
  buscar(@Param('id', IdPipe) id: string): Promise<Modelo> {
    return this.modelos.buscar(id)
  }

  @Papeis(...ESCRITA_CATALOGO.modelos)
  @Post()
  criar(@Body(new ZodPipe(criarModeloSchema)) entrada: CriarModeloInput): Promise<Modelo> {
    return this.modelos.criar(entrada)
  }

  @Papeis(...ESCRITA_CATALOGO.modelos)
  @Patch(':id')
  atualizar(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(atualizarModeloSchema)) entrada: AtualizarModeloInput,
  ): Promise<Modelo> {
    return this.modelos.atualizar(id, entrada)
  }
}
