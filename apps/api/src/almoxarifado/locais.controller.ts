import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common'
import {
  PERMISSOES_ALMOXARIFADO,
  atualizarLocalSchema,
  booleanoDeQuerySchema,
  criarLocalSchema,
  type AtualizarLocalInput,
  type CriarLocalInput,
  type Local,
  type Locais,
} from '@becas/shared'
import { z } from 'zod'
import { Papeis } from '../auth/decorators/papeis.decorator'
import { IdPipe } from '../comum/id.pipe'
import { ZodPipe } from '../comum/zod.pipe'
import { LocaisService } from './locais.service'

const listarLocaisQuerySchema = z.object({ ativo: booleanoDeQuerySchema.optional() })

@Controller('almoxarifado/locais')
export class LocaisController {
  constructor(private readonly locais: LocaisService) {}

  @Papeis(...PERMISSOES_ALMOXARIFADO.lerEstoque)
  @Get()
  listar(@Query(new ZodPipe(listarLocaisQuerySchema)) query: { ativo?: boolean }): Promise<Locais> {
    return this.locais.listar(query.ativo)
  }

  @Papeis(...PERMISSOES_ALMOXARIFADO.operar)
  @Post()
  criar(@Body(new ZodPipe(criarLocalSchema)) entrada: CriarLocalInput): Promise<Local> {
    return this.locais.criar(entrada)
  }

  @Papeis(...PERMISSOES_ALMOXARIFADO.operar)
  @Patch(':id')
  atualizar(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(atualizarLocalSchema)) entrada: AtualizarLocalInput,
  ): Promise<Local> {
    return this.locais.atualizar(id, entrada)
  }
}
