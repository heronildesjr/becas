import { describe, expect, it } from 'vitest'
import { criarModeloSchema } from './modelo.schemas'

const tipoPecaId = '0199b4a0-0000-7000-8000-000000000001'

describe('criarModeloSchema', () => {
  it('transforma descrição vazia em null', () => {
    const r = criarModeloSchema.parse({ tipoPecaId, nome: 'Beca tradicional', descricao: '  ' })
    expect(r.descricao).toBeNull()
  })

  it('limita a descrição a 500 caracteres', () => {
    expect(
      criarModeloSchema.safeParse({ tipoPecaId, nome: 'Beca', descricao: 'x'.repeat(501) }).success,
    ).toBe(false)
  })
})
