import { createParamDecorator, ExecutionContext } from '@nestjs/common'
import type { UsuarioSessao } from '@becas/shared'
import { naoAutenticado } from '../../comum/erro-api'
import type { RequisicaoAutenticada } from '../requisicao'

export const UsuarioAtual = createParamDecorator(
  (_dados: unknown, contexto: ExecutionContext): UsuarioSessao => {
    const usuario = contexto.switchToHttp().getRequest<RequisicaoAutenticada>().usuario
    if (!usuario) throw naoAutenticado()
    return usuario
  },
)
