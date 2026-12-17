import { Module } from '@nestjs/common'
import { ArmazenamentoService } from './armazenamento'
import { ArquivosController } from './arquivos.controller'
import { ArquivosService } from './arquivos.service'

@Module({
  controllers: [ArquivosController],
  providers: [ArmazenamentoService, ArquivosService],
  exports: [ArquivosService],
})
export class ArquivosModule {}
