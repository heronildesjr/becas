import { Module } from '@nestjs/common'
import { MontaveisController } from './montaveis.controller'
import { MontaveisService } from './montaveis.service'

/** Becas completas montáveis e peça-gargalo. Só lê o estoque: não depende do almoxarifado. */
@Module({
  controllers: [MontaveisController],
  providers: [MontaveisService],
})
export class ComposicaoModule {}
