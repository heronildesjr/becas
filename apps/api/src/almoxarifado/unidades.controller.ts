import { Controller, Get, Param, Query, Res } from '@nestjs/common'
import type { Response } from 'express'
import {
  PERMISSOES_ALMOXARIFADO,
  PERMISSOES_ESTOQUE,
  podeNoEstoque,
  listarMovimentosQuerySchema,
  listarUnidadesQuerySchema,
  type ListarMovimentosQuery,
  type ListarUnidadesQuery,
  type Movimento,
  type Paginado,
  type Unidade,
  type UnidadeResumo,
  type UsuarioSessao,
} from '@becas/shared'
import { Papeis } from '../auth/decorators/papeis.decorator'
import { UsuarioAtual } from '../auth/decorators/usuario-atual.decorator'
import { prepararRespostaCsv } from '../comum/csv'
import { IdPipe } from '../comum/id.pipe'
import { ZodPipe } from '../comum/zod.pipe'
import { MovimentosConsultaService } from './movimentos.service'
import { UnidadesService } from './unidades.service'

@Controller('almoxarifado/unidades')
@Papeis(...PERMISSOES_ALMOXARIFADO.lerEstoque)
export class UnidadesController {
  constructor(
    private readonly unidades: UnidadesService,
    private readonly movimentos: MovimentosConsultaService,
  ) {}

  @Get()
  listar(
    @Query(new ZodPipe(listarUnidadesQuerySchema)) query: ListarUnidadesQuery,
  ): Promise<Paginado<UnidadeResumo>> {
    return this.unidades.listar(query)
  }

  // as rotas fixas vêm antes de ':id', para não serem lidas como id
  @Papeis(...PERMISSOES_ESTOQUE.lerPainel)
  @Get('exportar')
  async exportar(
    @Query(new ZodPipe(listarUnidadesQuerySchema)) query: ListarUnidadesQuery,
    @UsuarioAtual() usuario: UsuarioSessao,
    @Res({ passthrough: true }) res: Response,
  ): Promise<string> {
    const csv = await this.unidades.exportar(query, podeNoEstoque(usuario.papel, 'lerCusto'))
    prepararRespostaCsv(res, 'unidades')
    return csv
  }

  @Get('por-codigo/:codigo')
  porCodigo(@Param('codigo') codigo: string): Promise<UnidadeResumo> {
    return this.unidades.porCodigo(codigo)
  }

  @Get(':id')
  buscar(
    @Param('id', IdPipe) id: string,
    @UsuarioAtual() usuario: UsuarioSessao,
  ): Promise<Unidade> {
    return this.unidades.buscar(id, usuario.papel)
  }

  @Get(':id/movimentos')
  linhaDoTempo(
    @Param('id', IdPipe) id: string,
    @Query(new ZodPipe(listarMovimentosQuerySchema)) query: ListarMovimentosQuery,
    @UsuarioAtual() usuario: UsuarioSessao,
  ): Promise<Paginado<Movimento>> {
    return this.movimentos.daUnidade(id, query, usuario.papel)
  }
}
