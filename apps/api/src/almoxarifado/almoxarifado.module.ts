import { Module } from '@nestjs/common'
import { FornecedoresController } from './fornecedores.controller'
import { FornecedoresService } from './fornecedores.service'
import { LocaisController } from './locais.controller'
import { LocaisService } from './locais.service'

@Module({
  controllers: [LocaisController, FornecedoresController],
  providers: [LocaisService, FornecedoresService],
})
export class AlmoxarifadoModule {}
