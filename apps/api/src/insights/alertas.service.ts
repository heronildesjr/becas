import { Injectable } from '@nestjs/common'
import type { AlertaMinimo, ListarAlertasQuery, Paginado } from '@becas/shared'
import { montarPaginado, saltar } from '../comum/paginacao'
import { PrismaService } from '../prisma/prisma.service'
import { situacaoDosMinimos, soAlertas } from './minimos'

/** Alertas de estoque mínimo (§5.1 do plano da F3): variantes com aptas no acervo abaixo dele. */
@Injectable()
export class AlertasService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(query: ListarAlertasQuery): Promise<Paginado<AlertaMinimo>> {
    const alertas = soAlertas(
      await situacaoDosMinimos(this.prisma, {
        ...(query.tipoPecaId === undefined ? {} : { tipoPecaId: query.tipoPecaId }),
        q: query.q,
      }),
    )
    const inicio = saltar(query)
    return montarPaginado(query, alertas.length, alertas.slice(inicio, inicio + query.pageSize))
  }

  /** Quantas variantes estão abaixo do mínimo (cartão do painel e do Início, menu). */
  async contar(): Promise<number> {
    return soAlertas(await situacaoDosMinimos(this.prisma)).length
  }
}
