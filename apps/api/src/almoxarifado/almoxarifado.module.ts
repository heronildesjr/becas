import { Module } from '@nestjs/common'
import { AlmoxarifadoService } from './almoxarifado.service'
import { FornecedoresController } from './fornecedores.controller'
import { FornecedoresService } from './fornecedores.service'
import { LocaisController } from './locais.controller'
import { MovimentosController } from './movimentos.controller'
import { LotesController } from './lotes.controller'
import { LotesService } from './lotes.service'
import { LocaisService } from './locais.service'

@Module({
  controllers: [LocaisController, FornecedoresController, LotesController, MovimentosController],
  providers: [AlmoxarifadoService, LocaisService, FornecedoresService, LotesService],
  exports: [AlmoxarifadoService],
})
export class AlmoxarifadoModule {}
