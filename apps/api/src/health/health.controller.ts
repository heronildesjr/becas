import { Controller, Get, HttpException, HttpStatus } from '@nestjs/common'
import { Publico } from '../auth/decorators/publico.decorator'
import { PrismaService } from '../prisma/prisma.service'

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Publico()
  @Get()
  vivo(): { status: 'ok'; uptime: number } {
    return { status: 'ok', uptime: Math.round(process.uptime()) }
  }

  /** Só o banco: Redis e MinIO ainda não são usados pelo código. */
  @Publico()
  @Get('ready')
  async pronto(): Promise<{ status: 'ok'; db: 'ok' }> {
    try {
      await this.prisma.$queryRaw`SELECT 1`
    } catch {
      throw new HttpException('Banco de dados indisponível', HttpStatus.SERVICE_UNAVAILABLE)
    }
    return { status: 'ok', db: 'ok' }
  }
}
