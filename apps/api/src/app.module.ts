import { Module } from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { APP_FILTER, APP_GUARD } from '@nestjs/core'
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler'
import { AuthModule } from './auth/auth.module'
import { EquipeAuthGuard } from './auth/equipe-auth.guard'
import { PapeisGuard } from './auth/papeis.guard'
import { ErroFilter } from './comum/erro.filter'
import { type Env, validarEnv } from './config/env'
import { HealthModule } from './health/health.module'
import { InsightsModule } from './insights/insights.module'
import { InventarioModule } from './inventario/inventario.module'
import { PrismaModule } from './prisma/prisma.module'
import { AlmoxarifadoModule } from './almoxarifado/almoxarifado.module'
import { ArquivosModule } from './arquivos/arquivos.module'
import { CatalogoModule } from './catalogo/catalogo.module'
import { ComposicaoModule } from './composicao/composicao.module'
import { DisponibilidadeModule } from './disponibilidade/disponibilidade.module'
import { UsuariosModule } from './usuarios/usuarios.module'

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../../.env'],
      validate: validarEnv,
    }),
    // limite geral generoso; login e refresh têm limites próprios (@Throttle)
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        throttlers: [{ ttl: 60_000, limit: 300 }],
        // nos testes de integração o limite atrapalharia; o teste de limite liga de novo
        skipIf: () => config.get('NODE_ENV', { infer: true }) === 'test',
      }),
    }),
    PrismaModule,
    HealthModule,
    AuthModule,
    UsuariosModule,
    CatalogoModule,
    AlmoxarifadoModule,
    ArquivosModule,
    ComposicaoModule,
    DisponibilidadeModule,
    InventarioModule,
    InsightsModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: ErroFilter },
    // ordem importa: limite, autenticação, papéis
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: EquipeAuthGuard },
    { provide: APP_GUARD, useClass: PapeisGuard },
  ],
})
export class AppModule {}
