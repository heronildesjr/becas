import { Module } from '@nestjs/common'
import { ArquivosModule } from '../arquivos/arquivos.module'
import { AlmoxarifadoService } from './almoxarifado.service'
import { ConsultasController } from './consultas.controller'
import { ConsultasService } from './consultas.service'
import { FornecedoresController } from './fornecedores.controller'
import { FornecedoresService } from './fornecedores.service'
import { ImportacaoService } from './importacao.service'
import { LocaisController } from './locais.controller'
import { LocaisService } from './locais.service'
import { LotesController } from './lotes.controller'
import { LotesService } from './lotes.service'
import { MovimentosController } from './movimentos.controller'
import { MovimentosConsultaService } from './movimentos.service'
import { SaldosController } from './saldos.controller'
import { SaldosService } from './saldos.service'
import { UnidadesController } from './unidades.controller'
import { UnidadesService } from './unidades.service'

@Module({
  imports: [ArquivosModule],
  controllers: [
    LocaisController,
    FornecedoresController,
    LotesController,
    MovimentosController,
    UnidadesController,
    SaldosController,
    ConsultasController,
  ],
  providers: [
    AlmoxarifadoService,
    LocaisService,
    FornecedoresService,
    LotesService,
    ImportacaoService,
    MovimentosConsultaService,
    UnidadesService,
    SaldosService,
    ConsultasService,
  ],
  exports: [AlmoxarifadoService],
})
export class AlmoxarifadoModule {}
