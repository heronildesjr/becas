import { Module } from '@nestjs/common'
import { GradesController } from './grades.controller'
import { GradesService } from './grades.service'
import { TiposController } from './tipos.controller'
import { TiposService } from './tipos.service'

@Module({
  controllers: [GradesController, TiposController],
  providers: [GradesService, TiposService],
})
export class CatalogoModule {}
