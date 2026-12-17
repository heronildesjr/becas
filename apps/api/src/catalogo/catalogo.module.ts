import { Module } from '@nestjs/common'
import { ConsultasController } from './consultas.controller'
import { ConsultasService } from './consultas.service'
import { GradesController } from './grades.controller'
import { GradesService } from './grades.service'
import { KitsController } from './kits.controller'
import { KitsService } from './kits.service'
import { ModelosController } from './modelos.controller'
import { ModelosService } from './modelos.service'
import { TiposController } from './tipos.controller'
import { TiposService } from './tipos.service'
import { VariantesController } from './variantes.controller'
import { VariantesService } from './variantes.service'

@Module({
  controllers: [
    GradesController,
    TiposController,
    ModelosController,
    VariantesController,
    KitsController,
    ConsultasController,
  ],
  providers: [
    GradesService,
    TiposService,
    ModelosService,
    VariantesService,
    KitsService,
    ConsultasService,
  ],
})
export class CatalogoModule {}
