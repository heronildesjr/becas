import { Reflector } from '@nestjs/core'
import { describe, expect, it } from 'vitest'
import { Papeis } from './decorators/papeis.decorator'
import { contextoDe, usuarioDe } from '../../test/guards-util'
import { PapeisGuard } from './papeis.guard'

@Papeis('ADMIN')
class SoAdmin {
  restrito(): void {}

  @Papeis('ALMOXARIFE', 'ADMIN')
  maisAberto(): void {}
}

class SemMetadado {
  qualquer(): void {}
}

describe('PapeisGuard', () => {
  const guard = new PapeisGuard(new Reflector())

  it('@Papeis("ADMIN") aceita ADMIN e nega ALMOXARIFE e ATENDENTE com 403', () => {
    expect(
      guard.canActivate(contextoDe(SoAdmin, 'restrito', { usuario: usuarioDe('ADMIN') })),
    ).toBe(true)
    for (const papel of ['ALMOXARIFE', 'ATENDENTE'] as const) {
      expect(() =>
        guard.canActivate(contextoDe(SoAdmin, 'restrito', { usuario: usuarioDe(papel) })),
      ).toThrowError(expect.objectContaining({ codigo: 'SEM_PERMISSAO' }) as Error)
    }
  })

  it('sem metadado aceita os três papéis', () => {
    for (const papel of ['ADMIN', 'ALMOXARIFE', 'ATENDENTE'] as const) {
      expect(
        guard.canActivate(contextoDe(SemMetadado, 'qualquer', { usuario: usuarioDe(papel) })),
      ).toBe(true)
    }
  })

  it('o decorator do handler vence o da classe', () => {
    expect(
      guard.canActivate(contextoDe(SoAdmin, 'maisAberto', { usuario: usuarioDe('ALMOXARIFE') })),
    ).toBe(true)
    expect(() =>
      guard.canActivate(contextoDe(SoAdmin, 'maisAberto', { usuario: usuarioDe('ATENDENTE') })),
    ).toThrowError(expect.objectContaining({ codigo: 'SEM_PERMISSAO' }) as Error)
  })

  it('rota com papéis e sem usuário autenticado dá 401', () => {
    expect(() => guard.canActivate(contextoDe(SoAdmin, 'restrito', {}))).toThrowError(
      expect.objectContaining({ codigo: 'NAO_AUTENTICADO' }) as Error,
    )
  })
})
