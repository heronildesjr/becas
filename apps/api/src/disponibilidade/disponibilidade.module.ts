import { Module } from '@nestjs/common'
import { DisponibilidadeController } from './disponibilidade.controller'
import { DisponibilidadeService } from './disponibilidade.service'

/**
 * Disponibilidade por variante e por dia, reservas, holds e negativas (F5). Depende só das
 * projeções do estoque, por leitura; o almoxarifado não conhece este módulo.
 */
@Module({
  controllers: [DisponibilidadeController],
  providers: [DisponibilidadeService],
  exports: [DisponibilidadeService],
})
export class DisponibilidadeModule {}
