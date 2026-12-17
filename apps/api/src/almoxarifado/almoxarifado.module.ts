import { Module } from '@nestjs/common'
import { AlmoxarifadoService } from './almoxarifado.service'
import { FornecedoresController } from './fornecedores.controller'
import { FornecedoresService } from './fornecedores.service'
import { LocaisController } from './locais.controller'
import { LocaisService } from './locais.service'

@Module({
  controllers: [LocaisController, FornecedoresController],
  providers: [AlmoxarifadoService, LocaisService, FornecedoresService],
  exports: [AlmoxarifadoService],
})
export class AlmoxarifadoModule {}
