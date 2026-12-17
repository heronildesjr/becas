import { describe, expect, it } from 'vitest'
import { PAPEIS_EQUIPE, ROTULO_PAPEL, papelEquipeSchema } from './papeis'

describe('papéis da equipe', () => {
  it('aceita os três papéis e rejeita os demais', () => {
    for (const papel of PAPEIS_EQUIPE) expect(papelEquipeSchema.safeParse(papel).success).toBe(true)
    expect(papelEquipeSchema.safeParse('CLIENTE').success).toBe(false)
  })

  it('tem rótulo em pt-BR para todo papel', () => {
    expect(Object.keys(ROTULO_PAPEL).sort()).toEqual([...PAPEIS_EQUIPE].sort())
    expect(ROTULO_PAPEL.ADMIN).toBe('Administrador')
  })
})
