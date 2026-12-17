import { Module } from '@nestjs/common'
import { GradesController } from './grades.controller'
import { GradesService } from './grades.service'
import { ModelosController } from './modelos.controller'
import { ModelosService } from './modelos.service'
import { VariantesController } from './variantes.controller'
import { VariantesService } from './variantes.service'
import { TiposController } from './tipos.controller'
import { TiposService } from './tipos.service'

@Module({
  controllers: [GradesController, TiposController, ModelosController, VariantesController],
  providers: [GradesService, TiposService, ModelosService, VariantesService],
})
export class CatalogoModule {}
