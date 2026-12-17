import { Controller, Get } from '@nestjs/common'
import { Publico } from '../auth/decorators/publico.decorator'

@Controller('health')
export class HealthController {
  @Publico()
  @Get()
  vivo(): { status: 'ok'; uptime: number } {
    return { status: 'ok', uptime: Math.round(process.uptime()) }
  }
}
