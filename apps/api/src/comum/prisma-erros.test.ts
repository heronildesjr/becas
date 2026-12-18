import { describe, expect, it } from 'vitest'
import { Prisma } from '../generated/prisma/client'
import { ehUnicidadeEm, restricaoDaUnicidade } from './prisma-erros'

const p2002 = (meta: Record<string, unknown>) =>
  new Prisma.PrismaClientKnownRequestError('duplicado', {
    code: 'P2002',
    clientVersion: 'teste',
    meta,
  })

describe('restricaoDaUnicidade', () => {
  it('lê o índice no formato do adapter do pg', () => {
    const erro = p2002({
      driverAdapterError: {
        cause: { constraint: { index: 'lote_entrada_importacao_hash_key' } },
      },
    })
    expect(restricaoDaUnicidade(erro)).toEqual(['lote_entrada_importacao_hash_key'])
    expect(ehUnicidadeEm(erro, 'importacao_hash')).toBe(true)
    expect(ehUnicidadeEm(erro, 'codigo')).toBe(false)
  })

  it('lê campos no formato antigo e no do adapter', () => {
    expect(ehUnicidadeEm(p2002({ target: ['importacao_hash'] }), 'importacao_hash')).toBe(true)
    expect(ehUnicidadeEm(p2002({ target: 'unidade_codigo_key' }), 'importacao_hash')).toBe(false)
    const comCampos = p2002({
      driverAdapterError: { cause: { constraint: { fields: ['codigo'] } } },
    })
    expect(restricaoDaUnicidade(comCampos)).toEqual(['codigo'])
  })

  it('outro erro, ou sem meta, não casa com nada', () => {
    expect(restricaoDaUnicidade(new Error('x'))).toEqual([])
    expect(ehUnicidadeEm(p2002({}), 'importacao_hash')).toBe(false)
  })
})
