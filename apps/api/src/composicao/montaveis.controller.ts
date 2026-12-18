import { Controller, Get, Query } from '@nestjs/common'
import {
  PERMISSOES_ESTOQUE,
  montaveisQuerySchema,
  type MontaveisQuery,
  type MontaveisResposta,
} from '@becas/shared'
import { Papeis } from '../auth/decorators/papeis.decorator'
import { ZodPipe } from '../comum/zod.pipe'
import { MontaveisService } from './montaveis.service'

@Controller('estoque/montaveis')
export class MontaveisController {
  constructor(private readonly montaveis: MontaveisService) {}

  @Papeis(...PERMISSOES_ESTOQUE.lerPainel)
  @Get()
  listar(
    @Query(new ZodPipe(montaveisQuerySchema)) query: MontaveisQuery,
  ): Promise<MontaveisResposta> {
    return this.montaveis.listar(query)
  }
}
