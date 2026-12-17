import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common'
import {
  ESCRITA_CATALOGO,
  atualizarKitSchema,
  criarKitSchema,
  listarKitsQuerySchema,
  type AtualizarKitInput,
  type CriarKitInput,
  type Kit,
  type ListarKitsQuery,
  type Paginado,
} from '@becas/shared'
import { Papeis } from '../auth/decorators/papeis.decorator'
import { IdPipe } from '../comum/id.pipe'
import { ZodPipe } from '../comum/zod.pipe'
import { KitsService } from './kits.service'

@Controller('catalogo/kits')
export class KitsController {
  constructor(private readonly kits: KitsService) {}

  @Get()
  listar(
    @Query(new ZodPipe(listarKitsQuerySchema)) query: ListarKitsQuery,
  ): Promise<Paginado<Kit>> {
    return this.kits.listar(query)
  }

  @Get(':id')
  buscar(@Param('id', IdPipe) id: string): Promise<Kit> {
    return this.kits.buscar(id)
  }

  @Papeis(...ESCRITA_CATALOGO.kits)
  @Post()
  criar(@Body(new ZodPipe(criarKitSchema)) entrada: CriarKitInput): Promise<Kit> {
    return this.kits.criar(entrada)
  }

  @Papeis(...ESCRITA_CATALOGO.kits)
  @Patch(':id')
  atualizar(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(atualizarKitSchema)) entrada: AtualizarKitInput,
  ): Promise<Kit> {
    return this.kits.atualizar(id, entrada)
  }
}
