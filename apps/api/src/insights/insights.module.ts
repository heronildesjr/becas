import { Module } from '@nestjs/common'
import { AlertasController } from './alertas.controller'
import { AlertasService } from './alertas.service'
import { PainelController } from './painel.controller'
import { PainelService } from './painel.service'

/**
 * Insights de estoque (CONTEXT §3.1): alertas de estoque mínimo e painel. Só lê o estoque, por SQL
 * na hora da consulta (D-101); não escreve em nada.
 */
@Module({
  controllers: [AlertasController, PainelController],
  providers: [AlertasService, PainelService],
})
export class InsightsModule {}
