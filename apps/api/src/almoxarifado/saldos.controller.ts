import { Controller, Get, Param, Query } from '@nestjs/common'
import {
  PERMISSOES_ALMOXARIFADO,
  listarMovimentosQuerySchema,
  listarSaldosQuerySchema,
  type ListarMovimentosQuery,
  type ListarSaldosQuery,
  type Movimento,
  type Paginado,
  type SaldoDaVariante,
  type SaldoDetalhe,
  type UsuarioSessao,
} from '@becas/shared'
import { Papeis } from '../auth/decorators/papeis.decorator'
import { UsuarioAtual } from '../auth/decorators/usuario-atual.decorator'
import { IdPipe } from '../comum/id.pipe'
import { ZodPipe } from '../comum/zod.pipe'
import { MovimentosConsultaService } from './movimentos.service'
import { SaldosService } from './saldos.service'

@Controller('almoxarifado/saldos')
@Papeis(...PERMISSOES_ALMOXARIFADO.lerEstoque)
export class SaldosController {
  constructor(
    private readonly saldos: SaldosService,
    private readonly movimentos: MovimentosConsultaService,
  ) {}

  @Get()
  listar(
    @Query(new ZodPipe(listarSaldosQuerySchema)) query: ListarSaldosQuery,
  ): Promise<Paginado<SaldoDaVariante>> {
    return this.saldos.listar(query)
  }

  @Get(':varianteId')
  detalhar(@Param('varianteId', IdPipe) varianteId: string): Promise<SaldoDetalhe> {
    return this.saldos.detalhar(varianteId)
  }

  @Get(':varianteId/movimentos')
  async movimentosDaVariante(
    @Param('varianteId', IdPipe) varianteId: string,
    @Query(new ZodPipe(listarMovimentosQuerySchema)) query: ListarMovimentosQuery,
    @UsuarioAtual() usuario: UsuarioSessao,
  ): Promise<Paginado<Movimento>> {
    await this.saldos.varianteDeQuantidade(varianteId)
    return this.movimentos.daVariante(varianteId, query, usuario.papel)
  }
}
