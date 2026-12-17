import { CONDICOES, RASTREIOS, REGRAS_COR } from '@becas/shared'
import { describe, expect, it } from 'vitest'
import { Condicao, RegraCor, Rastreio } from '../generated/prisma/enums'

// A ordem importa: o Postgres compara enum pela ordem de declaração.
describe('enums do catálogo', () => {
  it('Condicao do shared é igual à do Prisma, na mesma ordem', () => {
    expect(Object.values(Condicao)).toEqual([...CONDICOES])
  })
  it('Rastreio do shared é igual ao do Prisma, na mesma ordem', () => {
    expect(Object.values(Rastreio)).toEqual([...RASTREIOS])
  })
  it('RegraCor do shared é igual à do Prisma, na mesma ordem', () => {
    expect(Object.values(RegraCor)).toEqual([...REGRAS_COR])
  })
})
