import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import type { PapelEquipe } from '@becas/shared'
import { naoAutenticado, semPermissao } from '../comum/erro-api'
import { PAPEIS_CHAVE } from './decorators/papeis.decorator'
import type { RequisicaoAutenticada } from './requisicao'

/** Sem @Papeis(), qualquer papel autenticado passa. Handler vence classe. */
@Injectable()
export class PapeisGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(contexto: ExecutionContext): boolean {
    const permitidos = this.reflector.getAllAndOverride<PapelEquipe[] | undefined>(PAPEIS_CHAVE, [
      contexto.getHandler(),
      contexto.getClass(),
    ])
    if (!permitidos) return true

    const usuario = contexto.switchToHttp().getRequest<RequisicaoAutenticada>().usuario
    if (!usuario) throw naoAutenticado()
    if (!permitidos.includes(usuario.papel)) throw semPermissao()
    return true
  }
}
