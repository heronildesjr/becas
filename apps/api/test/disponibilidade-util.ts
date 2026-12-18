import type { NestExpressApplication } from '@nestjs/platform-express'
import { hojeNoFuso, somarDias } from '@becas/shared'
import { DisponibilidadeService } from '../src/disponibilidade/disponibilidade.service'
import { PrismaService } from '../src/prisma/prisma.service'

/** Dia relativo a hoje no fuso do negócio, como a validação da reserva enxerga. */
export const dia = (n: number): string => somarDias(hojeNoFuso(), n)

export const servicoDe = (app: NestExpressApplication) => app.get(DisponibilidadeService)

/** Linhas da tabela, lidas direto (para conferir o que foi e o que não foi gravado). */
export async function contarLinhas(app: NestExpressApplication) {
  const prisma = app.get(PrismaService)
  const [reservas, negativas] = await Promise.all([
    prisma.reserva.count(),
    prisma.demandaNegada.count(),
  ])
  return { reservas, negativas }
}

/** Item de reserva com retirada e devolução relativas a hoje. */
export const item = (
  varianteId: string,
  qtd: number,
  retirada: number,
  devolucao: number,
  extra: { condicaoMinima?: 'NOVA' | 'SEMINOVA' | 'USADA' | 'DESGASTADA' } = {},
) => ({ varianteId, qtd, retirada: dia(retirada), devolucao: dia(devolucao), ...extra })
