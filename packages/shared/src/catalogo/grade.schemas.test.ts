import { describe, expect, it } from 'vitest'
import { atualizarGradeSchema, criarGradeSchema, tamanhosForaDaGrade } from './grade.schemas'

const tamanho = (
  rotulo: string,
  medidaMin: number | null = null,
  medidaMax: number | null = null,
) => ({
  rotulo,
  medidaMin,
  medidaMax,
})

describe('criarGradeSchema', () => {
  it('aceita uma grade válida e normaliza o texto', () => {
    const r = criarGradeSchema.parse({
      nome: '  Becas   PP a XGG ',
      tamanhos: [tamanho(' PP ', 150, 157), tamanho('P')],
    })
    expect(r.nome).toBe('Becas PP a XGG')
    expect(r.tamanhos[0]?.rotulo).toBe('PP')
  })

  it('acusa rótulo repetido pela chave', () => {
    const r = criarGradeSchema.safeParse({
      nome: 'Grade',
      tamanhos: [tamanho('Único'), tamanho('unico')],
    })
    expect(r.success).toBe(false)
    const issue = r.error?.issues.find((i) => i.message === 'Rótulo repetido')
    expect(issue?.path).toEqual(['tamanhos', 1, 'rotulo'])
  })

  it('rejeita medida máxima menor que a mínima', () => {
    const r = criarGradeSchema.safeParse({
      nome: 'Grade',
      tamanhos: [tamanho('M', 170, 160)],
    })
    expect(r.success).toBe(false)
    expect(r.error?.issues[0]?.path).toEqual(['tamanhos', 0, 'medidaMax'])
  })

  it('aceita medida só de um lado e exige ao menos um tamanho', () => {
    expect(
      criarGradeSchema.safeParse({ nome: 'Grade', tamanhos: [tamanho('M', 160)] }).success,
    ).toBe(true)
    expect(criarGradeSchema.safeParse({ nome: 'Grade', tamanhos: [] }).success).toBe(false)
  })
})

describe('atualizarGradeSchema', () => {
  it('aceita parcial e aplica as regras quando há tamanhos', () => {
    expect(atualizarGradeSchema.safeParse({ ativo: false }).success).toBe(true)
    expect(atualizarGradeSchema.safeParse({ tamanhos: [tamanho('M'), tamanho('m')] }).success).toBe(
      false,
    )
  })
})

describe('tamanhosForaDaGrade', () => {
  it('devolve os índices fora da grade', () => {
    expect(tamanhosForaDaGrade(['a', 'x', 'b', 'y'], ['a', 'b'])).toEqual([1, 3])
    expect(tamanhosForaDaGrade(['a'], ['a'])).toEqual([])
  })
})
