import { describe, expect, it } from 'vitest'
import { criarKitSchema, atualizarKitSchema, problemasDosItensDoKit } from './kit.schemas'

const tipoA = '0199b4a0-0000-7000-8000-00000000000a'
const tipoB = '0199b4a0-0000-7000-8000-00000000000b'
const modelo1 = '0199b4a0-0000-7000-8000-0000000000c1'

function item(parcial: Record<string, unknown> = {}) {
  return {
    tipoPecaId: tipoA,
    modeloId: null,
    qtd: 1,
    obrigatorio: true,
    regraCor: 'FIXA' as const,
    condicaoMin: null,
    ...parcial,
  }
}

function criar(itens: unknown[]) {
  return criarKitSchema.safeParse({ nome: 'Beca completa', descricao: null, itens })
}

describe('criarKitSchema', () => {
  it('aceita um kit com itens válidos', () => {
    expect(criar([item(), item({ tipoPecaId: tipoB, obrigatorio: false })]).success).toBe(true)
  })

  it('kit sem item obrigatório é rejeitado', () => {
    const r = criar([item({ obrigatorio: false }), item({ tipoPecaId: tipoB, obrigatorio: false })])
    expect(r.success).toBe(false)
    const issue = r.error?.issues.find((i) => i.path.join('.') === 'itens')
    expect(issue?.message).toBe('O kit precisa de pelo menos um item obrigatório')
  })

  it('rejeita kit sem itens', () => {
    const r = criar([])
    expect(r.success).toBe(false)
    expect(r.error?.issues[0]?.message).toBe('Adicione pelo menos um item')
  })

  it('rejeita item repetido (mesmo tipo e modelo)', () => {
    const r = criar([item({ modeloId: modelo1 }), item({ modeloId: modelo1 })])
    expect(r.success).toBe(false)
    expect(r.error?.issues[0]?.path).toEqual(['itens', 1, 'modeloId'])
  })

  it('rejeita item genérico junto de específico do mesmo tipo', () => {
    const r = criar([item(), item({ modeloId: modelo1 })])
    expect(r.success).toBe(false)
    expect(r.error?.issues[0]?.message).toBe('Este tipo de peça já tem um item com qualquer modelo')
    expect(r.error?.issues[0]?.path).toEqual(['itens', 1, 'modeloId'])
  })

  it('aceita específicos diferentes do mesmo tipo', () => {
    const modelo2 = '0199b4a0-0000-7000-8000-0000000000c2'
    expect(criar([item({ modeloId: modelo1 }), item({ modeloId: modelo2 })]).success).toBe(true)
  })

  it('rejeita quantidade zero ou acima de 20', () => {
    expect(criar([item({ qtd: 0 })]).success).toBe(false)
    expect(criar([item({ qtd: 21 })]).success).toBe(false)
  })

  it('rejeita inservível como condição mínima do item', () => {
    expect(criar([item({ condicaoMin: 'INSERVIVEL' })]).success).toBe(false)
  })
})

describe('atualizarKitSchema', () => {
  it('só valida os itens quando eles vêm', () => {
    expect(atualizarKitSchema.safeParse({ nome: 'Novo nome' }).success).toBe(true)
    expect(atualizarKitSchema.safeParse({ itens: [item({ obrigatorio: false })] }).success).toBe(
      false,
    )
  })
})

describe('problemasDosItensDoKit', () => {
  it('devolve lista vazia para itens corretos', () => {
    expect(problemasDosItensDoKit([item()])).toEqual([])
  })
})

describe('cor fixa do item (D-097)', () => {
  const kit = (extra: Record<string, unknown>) => ({
    nome: 'Kit',
    descricao: null,
    itens: [item(extra)],
  })

  it('ausente ou vazia vira null; com texto, espaços normalizados', () => {
    expect(criarKitSchema.parse(kit({})).itens[0]?.corFixa).toBeNull()
    expect(criarKitSchema.parse(kit({ corFixa: '   ' })).itens[0]?.corFixa).toBeNull()
    expect(criarKitSchema.parse(kit({ corFixa: ' Azul  royal ' })).itens[0]?.corFixa).toBe(
      'Azul royal',
    )
  })

  it('em item por turma é recusada em itens.N.corFixa', () => {
    const r = criarKitSchema.safeParse(kit({ regraCor: 'POR_TURMA', corFixa: 'Azul' }))
    expect(r.success).toBe(false)
    expect(r.error?.issues.map((i) => i.path.join('.'))).toContain('itens.0.corFixa')
  })

  it('acima de 40 caracteres é recusada', () => {
    expect(criarKitSchema.safeParse(kit({ corFixa: 'x'.repeat(41) })).success).toBe(false)
  })
})
