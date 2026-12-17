import { describe, expect, it } from 'vitest'
import { ehConflitoDeSerializacao } from './transacao'

function erroDoAdapter(causa: unknown): Error {
  const erro = new Error('TransactionWriteConflict', { cause: causa })
  erro.name = 'DriverAdapterError'
  return erro
}

describe('ehConflitoDeSerializacao', () => {
  it('reconhece a falha de serialização vinda do adapter do pg', () => {
    expect(ehConflitoDeSerializacao(erroDoAdapter({ kind: 'TransactionWriteConflict' }))).toBe(true)
    expect(ehConflitoDeSerializacao(erroDoAdapter({ originalCode: '40001' }))).toBe(true)
  })

  it('não confunde outros erros do adapter nem erros comuns', () => {
    expect(ehConflitoDeSerializacao(erroDoAdapter({ kind: 'UniqueConstraintViolation' }))).toBe(
      false,
    )
    expect(ehConflitoDeSerializacao(erroDoAdapter(undefined))).toBe(false)
    expect(ehConflitoDeSerializacao(new Error('x'))).toBe(false)
    expect(ehConflitoDeSerializacao('texto')).toBe(false)
  })
})
