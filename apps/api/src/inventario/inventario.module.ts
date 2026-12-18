import { Module } from '@nestjs/common'
import { AlmoxarifadoModule } from '../almoxarifado/almoxarifado.module'
import { AprovacaoService } from './aprovacao.service'
import { ContagensController } from './contagens.controller'
import { ContagensService } from './contagens.service'

/**
 * Contagem de inventário (RA-06). Importa o almoxarifado (o ajuste da aprovação vai pelo
 * `AlmoxarifadoService.movimentar()`); o almoxarifado não importa nada daqui.
 */
@Module({
  imports: [AlmoxarifadoModule],
  controllers: [ContagensController],
  providers: [ContagensService, AprovacaoService],
})
export class InventarioModule {}
