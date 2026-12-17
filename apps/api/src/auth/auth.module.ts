import { Module } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { JwtModule } from '@nestjs/jwt'
import type { Env } from '../config/env'
import { JWT_ALGORITMO } from './auth.constantes'
import { AuthController } from './auth.controller'
import { AuthService } from './auth.service'
import { SenhaService } from './senha.service'
import { SessaoService } from './sessao.service'

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        secret: config.get('JWT_EQUIPE_SECRET', { infer: true }),
        signOptions: { algorithm: JWT_ALGORITMO },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, SenhaService, SessaoService],
  // o JwtModule é exportado para o guard global, registrado no AppModule
  exports: [JwtModule, SenhaService, SessaoService],
})
export class AuthModule {}
