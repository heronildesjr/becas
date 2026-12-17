import type { ExecutionContext } from '@nestjs/common'
import type { UsuarioSessao } from '@becas/shared'
import type { RequisicaoAutenticada } from '../src/auth/requisicao'

type Alvo = new (...args: never[]) => object

/** Contexto mínimo de execução HTTP para testar guards sem subir a aplicação. */
export function contextoDe(
  classe: Alvo,
  metodo: string,
  requisicao: Partial<RequisicaoAutenticada>,
): ExecutionContext {
  const handler = (classe.prototype as Record<string, () => void>)[metodo]
  if (!handler) throw new Error(`método ${metodo} não existe`)
  const contexto = {
    getHandler: () => handler,
    getClass: () => classe,
    switchToHttp: () => ({ getRequest: () => requisicao }),
  }
  return contexto as unknown as ExecutionContext
}

export const usuarioDe = (papel: UsuarioSessao['papel']): UsuarioSessao => ({
  id: '0198a000-0000-7000-8000-000000000001',
  nome: 'Teste',
  email: 't@exemplo.local',
  papel,
})
