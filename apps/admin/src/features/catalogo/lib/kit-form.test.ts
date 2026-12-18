import { describe, expect, it } from 'vitest'
import type { Kit } from '@becas/shared'
import {
  CONDICAO_PADRAO,
  QUALQUER_MODELO,
  formParaApi,
  itemVazio,
  kitFormSchema,
  kitParaDuplicar,
  kitParaForm,
} from './kit-form'

const TIPO = '0197a3a0-0000-7000-8000-000000000001'
const MODELO = '0197a3a0-0000-7000-8000-000000000002'
const OUTRO_TIPO = '0197a3a0-0000-7000-8000-000000000003'

function kitDe(nome: string): Kit {
  const tipo = (id: string, nomeTipo: string) => ({
    id,
    nome: nomeTipo,
    rastreio: 'UNITARIO' as const,
    ativo: true,
    condicaoMinLocacao: 'USADA' as const,
  })
  return {
    id: '0197a3a0-0000-7000-8000-000000000009',
    nome,
    descricao: null,
    ativo: true,
    criadoEm: '2026-01-01T00:00:00.000Z',
    atualizadoEm: '2026-01-01T00:00:00.000Z',
    itens: [
      {
        id: '0197a3a0-0000-7000-8000-0000000000a1',
        ordem: 1,
        tipoPeca: tipo(OUTRO_TIPO, 'Capelo'),
        modelo: null,
        qtd: 1,
        obrigatorio: false,
        regraCor: 'POR_TURMA',
        corFixa: null,
        condicaoMin: null,
      },
      {
        id: '0197a3a0-0000-7000-8000-0000000000a2',
        ordem: 0,
        tipoPeca: tipo(TIPO, 'Beca'),
        modelo: { id: MODELO, nome: 'Beca de cetim', ativo: true },
        qtd: 2,
        obrigatorio: true,
        regraCor: 'FIXA',
        corFixa: null,
        condicaoMin: 'SEMINOVA',
      },
    ],
  }
}

describe('kitParaForm e formParaApi', () => {
  it('ida e volta troca as sentinelas por null e de volta', () => {
    const form = kitParaForm(kitDe('Beca completa'))
    expect(form.itens.map((i) => i.tipoPecaId)).toEqual([TIPO, OUTRO_TIPO])
    expect(form.itens[1]).toMatchObject({ modeloId: QUALQUER_MODELO, condicaoMin: CONDICAO_PADRAO })

    const api = formParaApi(kitFormSchema.parse(form))
    expect(api.itens[0]).toEqual({
      tipoPecaId: TIPO,
      modeloId: MODELO,
      qtd: 2,
      obrigatorio: true,
      regraCor: 'FIXA',
      corFixa: null,
      condicaoMin: 'SEMINOVA',
    })
    expect(api.itens[1]).toMatchObject({ modeloId: null, condicaoMin: null })
    expect(api.descricao).toBeNull()
  })

  it('a cor fixa gravada volta para a API, e item por turma não leva cor', () => {
    const kit = kitDe('Kit com cor')
    const [porTurma, fixa] = kit.itens
    if (!porTurma || !fixa) throw new Error('kit de teste sem itens')
    const comCor = {
      ...kit,
      itens: [
        { ...porTurma, corFixa: 'Azul' },
        { ...fixa, corFixa: 'Preto' },
      ],
    }
    const api = formParaApi(kitFormSchema.parse(kitParaForm(comCor)))
    expect(api.itens.map((i) => i.corFixa)).toEqual(['Preto', null])
  })

  it('o corpo da API não leva id de item nem sentinela', () => {
    const api = formParaApi(kitFormSchema.parse(kitParaForm(kitDe('Kit X'))))
    expect(JSON.stringify(api)).not.toContain(QUALQUER_MODELO)
    expect(JSON.stringify(api)).not.toContain(CONDICAO_PADRAO)
    expect(Object.keys(api.itens[0] ?? {})).not.toContain('id')
  })
})

describe('kitParaForm com tipo endurecido', () => {
  it('condição mais frouxa que a do tipo volta para o padrão do tipo', () => {
    const kit = kitDe('Kit X')
    const item = kit.itens.find((i) => i.condicaoMin === 'SEMINOVA')
    if (!item) throw new Error('item de teste ausente')
    item.tipoPeca = { ...item.tipoPeca, condicaoMinLocacao: 'NOVA' }
    const form = kitParaForm(kit)
    expect(form.itens.find((i) => i.tipoPecaId === TIPO)?.condicaoMin).toBe(CONDICAO_PADRAO)
    expect(kitFormSchema.safeParse(form).success).toBe(true)
  })

  it('condição igual ou mais exigente que a do tipo é mantida', () => {
    const form = kitParaForm(kitDe('Kit X'))
    expect(form.itens.find((i) => i.tipoPecaId === TIPO)?.condicaoMin).toBe('SEMINOVA')
  })
})

describe('kitParaDuplicar', () => {
  it('prefixa o nome', () => {
    expect(kitParaDuplicar(kitDe('Beca completa')).nome).toBe('Cópia de Beca completa')
  })

  it('corta o nome em 80 caracteres', () => {
    const nome = kitParaDuplicar(kitDe('a'.repeat(80))).nome
    expect(nome.length).toBeLessThanOrEqual(80)
    expect(nome.startsWith('Cópia de ')).toBe(true)
  })
})

describe('kitFormSchema', () => {
  const base = { nome: 'Kit', descricao: '' }

  it('recusa kit sem item obrigatório no caminho itens', () => {
    const r = kitFormSchema.safeParse({
      ...base,
      itens: [{ ...itemVazio(), tipoPecaId: TIPO, obrigatorio: false }],
    })
    expect(r.success).toBe(false)
    expect(r.error?.issues.some((i) => i.path.join('.') === 'itens')).toBe(true)
  })

  it('pede o tipo de peça do item', () => {
    const r = kitFormSchema.safeParse({ ...base, itens: [itemVazio()] })
    expect(r.error?.issues.map((i) => i.path.join('.'))).toContain('itens.0.tipoPecaId')
  })

  it('recusa item repetido', () => {
    const item = { ...itemVazio(), tipoPecaId: TIPO }
    const r = kitFormSchema.safeParse({ ...base, itens: [item, item] })
    expect(r.error?.issues.map((i) => i.path.join('.'))).toContain('itens.1.modeloId')
  })

  it('aceita kit válido', () => {
    const r = kitFormSchema.safeParse({
      ...base,
      itens: [{ ...itemVazio(), tipoPecaId: TIPO }],
    })
    expect(r.success).toBe(true)
  })
})
