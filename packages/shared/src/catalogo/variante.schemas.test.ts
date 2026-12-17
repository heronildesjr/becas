import { describe, expect, it } from 'vitest'
import { chaveTexto } from '../comum/texto'
import { combinarVariantes, gerarVariantesSchema, rotuloVariante } from './variante.schemas'

const modeloId = '0199b4a0-0000-7000-8000-000000000001'
const ids = (n: number) =>
  Array.from({ length: n }, (_, i) => `0199b4a0-0000-7000-8000-${String(i + 10).padStart(12, '0')}`)

describe('gerarVariantesSchema', () => {
  it('aceita tamanhos e cores válidos', () => {
    expect(
      gerarVariantesSchema.safeParse({
        modeloId,
        tamanhoIds: ids(2),
        cores: ['Preto', 'Azul royal'],
      }).success,
    ).toBe(true)
  })

  it('acusa cores repetidas pela chave', () => {
    const r = gerarVariantesSchema.safeParse({
      modeloId,
      tamanhoIds: ids(1),
      cores: ['Azul royal', 'azul  ROYAL'],
    })
    expect(r.success).toBe(false)
    expect(r.error?.issues[0]?.path).toEqual(['cores', 1])
  })

  it('limita a 200 variantes por vez', () => {
    const cores = Array.from({ length: 6 }, (_, i) => `Cor ${i}`)
    const r = gerarVariantesSchema.safeParse({ modeloId, tamanhoIds: ids(40), cores })
    expect(r.success).toBe(false)
    expect(r.error?.issues[0]?.message).toBe('No máximo 200 variantes por vez')
    expect(
      gerarVariantesSchema.safeParse({
        modeloId,
        tamanhoIds: ids(40),
        cores: cores.slice(0, 5),
      }).success,
    ).toBe(true)
  })

  it('rejeita tamanho repetido', () => {
    const [a] = ids(1)
    expect(
      gerarVariantesSchema.safeParse({ modeloId, tamanhoIds: [a, a], cores: ['Preto'] }).success,
    ).toBe(false)
  })
})

describe('combinarVariantes', () => {
  it('marca as combinações que já existem', () => {
    const [t1, t2] = ids(2) as [string, string]
    const r = combinarVariantes(
      [t1, t2],
      ['Preto', 'Azul Royal'],
      [{ tamanhoId: t1, corChave: chaveTexto('azul royal') }],
    )
    expect(r).toEqual([
      { tamanhoId: t1, cor: 'Preto', existe: false },
      { tamanhoId: t1, cor: 'Azul Royal', existe: true },
      { tamanhoId: t2, cor: 'Preto', existe: false },
      { tamanhoId: t2, cor: 'Azul Royal', existe: false },
    ])
  })
})

describe('rotuloVariante', () => {
  it('junta modelo, tamanho e cor', () => {
    expect(
      rotuloVariante({ modelo: 'Beca tradicional de cetim', tamanho: 'M', cor: 'Preto' }),
    ).toBe('Beca tradicional de cetim · M · Preto')
  })
})
