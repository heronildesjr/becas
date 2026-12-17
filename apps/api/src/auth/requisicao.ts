import type { UsuarioSessao } from '@becas/shared'
import type { Request } from 'express'

export interface RequisicaoAutenticada extends Request {
  usuario?: UsuarioSessao
}
