import { Controller, Get, Query } from '@nestjs/common'
import { PERMISSOES_DISPONIBILIDADE, type DisponibilidadeResposta } from '@becas/shared'
import { Papeis } from '../auth/decorators/papeis.decorator'
import { DisponibilidadeService } from './disponibilidade.service'

/** Só leitura por HTTP na F5 (D-126): reservar e liberar são do service, para a F6 e a F8. */
@Controller('disponibilidade')
export class DisponibilidadeController {
  constructor(private readonly disponibilidade: DisponibilidadeService) {}

  @Papeis(...PERMISSOES_DISPONIBILIDADE.consultar)
  @Get()
  consultar(@Query() query: unknown): Promise<DisponibilidadeResposta> {
    return this.disponibilidade.consultar(query)
  }
}
