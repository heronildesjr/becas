import { Controller, Get, Param, Query } from '@nestjs/common'
import {
  PERMISSOES_ALMOXARIFADO,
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

  // antes de ':id' para a rota fixa não ser lida como id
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
