import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common'
import {
  ESCRITA_CATALOGO,
  atualizarTipoPecaSchema,
  criarTipoPecaSchema,
  listarTiposPecaQuerySchema,
  type AtualizarTipoPecaInput,
  type CriarTipoPecaInput,
  type ListarTiposPecaQuery,
  type Paginado,
  type TipoPeca,
} from '@becas/shared'
import { Papeis } from '../auth/decorators/papeis.decorator'
import { IdPipe } from '../comum/id.pipe'
import { ZodPipe } from '../comum/zod.pipe'
import { TiposService } from './tipos.service'

@Controller('catalogo/tipos')
export class TiposController {
  constructor(private readonly tipos: TiposService) {}

  @Get()
  listar(
    @Query(new ZodPipe(listarTiposPecaQuerySchema)) query: ListarTiposPecaQuery,
  ): Promise<Paginado<TipoPeca>> {
    return this.tipos.listar(query)
  }

  @Get(':id')
  buscar(@Param('id', IdPipe) id: string): Promise<TipoPeca> {
    return this.tipos.buscar(id)
  }

  @Papeis(...ESCRITA_CATALOGO.tipos)
  @Post()
  criar(@Body(new ZodPipe(criarTipoPecaSchema)) entrada: CriarTipoPecaInput): Promise<TipoPeca> {
    return this.tipos.criar(entrada)
  }

  @Papeis(...ESCRITA_CATALOGO.tipos)
  @Patch(':id')
  atualizar(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(atualizarTipoPecaSchema)) entrada: AtualizarTipoPecaInput,
  ): Promise<TipoPeca> {
    return this.tipos.atualizar(id, entrada)
  }
}
