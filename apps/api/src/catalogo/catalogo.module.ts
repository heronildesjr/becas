import { Module } from '@nestjs/common'
import { GradesController } from './grades.controller'
import { GradesService } from './grades.service'
import { ModelosController } from './modelos.controller'
import { ModelosService } from './modelos.service'
import { TiposController } from './tipos.controller'
import { TiposService } from './tipos.service'

@Module({
  controllers: [GradesController, TiposController, ModelosController],
  providers: [GradesService, TiposService, ModelosService],
})
export class CatalogoModule {}
