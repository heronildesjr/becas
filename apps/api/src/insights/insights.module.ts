import { Module } from '@nestjs/common'
import { AlertasController } from './alertas.controller'
import { AlertasService } from './alertas.service'

/**
 * Insights de estoque (CONTEXT §3.1): alertas de estoque mínimo e painel. Só lê o estoque, por SQL
 * na hora da consulta (D-101); não escreve em nada.
 */
@Module({
  controllers: [AlertasController],
  providers: [AlertasService],
})
export class InsightsModule {}
