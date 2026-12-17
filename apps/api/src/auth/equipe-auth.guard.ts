import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { JwtService } from '@nestjs/jwt'
import { naoAutenticado } from '../comum/erro-api'
import { PrismaService } from '../prisma/prisma.service'
import { JWT_ALGORITMO, JWT_AUDIENCE_EQUIPE, JWT_ISSUER } from './auth.constantes'
import { PUBLICO_CHAVE } from './decorators/publico.decorator'
import type { RequisicaoAutenticada } from './requisicao'

/**
 * Nega por padrão: toda rota sem @Publico() exige Bearer válido do realm equipe.
 * Usuário (ativo e papel) é lido do banco a cada requisição, não do token.
 */
@Injectable()
export class EquipeAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const publico = this.reflector.getAllAndOverride<boolean | undefined>(PUBLICO_CHAVE, [
      contexto.getHandler(),
      contexto.getClass(),
    ])
    if (publico) return true

    const requisicao = contexto.switchToHttp().getRequest<RequisicaoAutenticada>()
    const token = this.extrairBearer(requisicao.headers.authorization)
    if (!token) throw naoAutenticado()

    const usuarioId = await this.validarToken(token)
    const usuario = await this.prisma.usuario.findUnique({
      where: { id: usuarioId },
      select: { id: true, nome: true, email: true, papel: true, ativo: true },
    })
    if (!usuario?.ativo) throw naoAutenticado()

    requisicao.usuario = {
      id: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      papel: usuario.papel,
    }
    return true
  }

  private extrairBearer(cabecalho: string | undefined): string | null {
    const [esquema, token] = cabecalho?.split(' ') ?? []
    return esquema?.toLowerCase() === 'bearer' && token ? token : null
  }

  private async validarToken(token: string): Promise<string> {
    try {
      const payload = await this.jwt.verifyAsync<{ sub?: string }>(token, {
        algorithms: [JWT_ALGORITMO],
        audience: JWT_AUDIENCE_EQUIPE,
        issuer: JWT_ISSUER,
      })
      if (!payload.sub) throw naoAutenticado()
      return payload.sub
    } catch {
      throw naoAutenticado()
    }
  }
}
