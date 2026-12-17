import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common'
import {
  PERMISSOES_ALMOXARIFADO,
  criarLoteSchema,
  listarLotesQuerySchema,
  type CriarLoteInput,
  type ListarLotesQuery,
  type Lote,
  type LoteResumo,
  type Paginado,
  type UsuarioSessao,
} from '@becas/shared'
import { Papeis } from '../auth/decorators/papeis.decorator'
import { UsuarioAtual } from '../auth/decorators/usuario-atual.decorator'
import { IdPipe } from '../comum/id.pipe'
import { ZodPipe } from '../comum/zod.pipe'
import { LotesService } from './lotes.service'

@Controller('almoxarifado/lotes')
export class LotesController {
  constructor(private readonly lotes: LotesService) {}

  @Papeis(...PERMISSOES_ALMOXARIFADO.lerEntradas)
  @Get()
  listar(
    @Query(new ZodPipe(listarLotesQuerySchema)) query: ListarLotesQuery,
  ): Promise<Paginado<LoteResumo>> {
    return this.lotes.listar(query)
  }

  @Papeis(...PERMISSOES_ALMOXARIFADO.lerEntradas)
  @Get(':id')
  buscar(@Param('id', IdPipe) id: string): Promise<Lote> {
    return this.lotes.buscar(id)
  }

  @Papeis(...PERMISSOES_ALMOXARIFADO.operar)
  @Post()
  criar(
    @Body(new ZodPipe(criarLoteSchema)) entrada: CriarLoteInput,
    @UsuarioAtual() usuario: UsuarioSessao,
  ): Promise<Lote> {
    return this.lotes.criar(entrada, usuario.id)
  }
}
