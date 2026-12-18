import { Controller, Get, Query } from '@nestjs/common'
import {
  PERMISSOES_ALMOXARIFADO,
  buscaAlmoxarifadoQuerySchema,
  type BuscaAlmoxarifado,
  type BuscaAlmoxarifadoQuery,
  type ResumoAlmoxarifado,
} from '@becas/shared'
import { Papeis } from '../auth/decorators/papeis.decorator'
import { ZodPipe } from '../comum/zod.pipe'
import { ConsultasService } from './consultas.service'

@Controller('almoxarifado')
@Papeis(...PERMISSOES_ALMOXARIFADO.lerEstoque)
export class ConsultasController {
  constructor(private readonly consultas: ConsultasService) {}

  @Get('resumo')
  resumo(): Promise<ResumoAlmoxarifado> {
    return this.consultas.resumo()
  }

  @Get('busca')
  buscar(
    @Query(new ZodPipe(buscaAlmoxarifadoQuerySchema)) query: BuscaAlmoxarifadoQuery,
  ): Promise<BuscaAlmoxarifado> {
    return this.consultas.buscar(query.q)
  }
}
