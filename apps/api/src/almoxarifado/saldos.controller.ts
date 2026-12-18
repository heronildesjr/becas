import { Controller, Get, Param, Query, Res } from '@nestjs/common'
import type { Response } from 'express'
import {
  PERMISSOES_ALMOXARIFADO,
  PERMISSOES_ESTOQUE,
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
import { prepararRespostaCsv } from '../comum/csv'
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

  // antes de ':varianteId', para não ser lida como id
  @Papeis(...PERMISSOES_ESTOQUE.lerPainel)
  @Get('exportar')
  async exportar(
    @Query(new ZodPipe(listarSaldosQuerySchema)) query: ListarSaldosQuery,
    @Res({ passthrough: true }) res: Response,
  ): Promise<string> {
    const csv = await this.saldos.exportar(query)
    prepararRespostaCsv(res, 'saldos')
    return csv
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
