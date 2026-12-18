import { Controller, Get, Query } from '@nestjs/common'
import {
  PERMISSOES_ESTOQUE,
  listarAlertasQuerySchema,
  type AlertaMinimo,
  type ListarAlertasQuery,
  type Paginado,
} from '@becas/shared'
import { Papeis } from '../auth/decorators/papeis.decorator'
import { ZodPipe } from '../comum/zod.pipe'
import { AlertasService } from './alertas.service'

@Controller('estoque/alertas')
export class AlertasController {
  constructor(private readonly alertas: AlertasService) {}

  @Papeis(...PERMISSOES_ESTOQUE.lerAlertas)
  @Get()
  listar(
    @Query(new ZodPipe(listarAlertasQuerySchema)) query: ListarAlertasQuery,
  ): Promise<Paginado<AlertaMinimo>> {
    return this.alertas.listar(query)
  }
}
