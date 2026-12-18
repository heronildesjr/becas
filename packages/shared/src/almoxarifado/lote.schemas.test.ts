import { describe, expect, it } from 'vitest'
import { hojeNoFuso } from '../comum/data'
import { importarLoteQuerySchema } from './importacao.schemas'
import { criarLoteSchema, loteItemEntradaSchema } from './lote.schemas'

const VARIANTE = '0190a000-0000-7000-8000-0000000000b1'
const LOCAL = '0190a000-0000-7000-8000-0000000000a1'
const FORNECEDOR = '0190a000-0000-7000-8000-0000000000c1'
const BAIXA = '0190a000-0000-7000-8000-0000000000d1'

function item(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    varianteId: VARIANTE,
    condicao: 'NOVA',
    localId: LOCAL,
    qtd: 2,
    custoUnit: 8500,
    codigos: null,
    rastreioEsperado: 'UNITARIO',
    corrigeBaixaId: null,
    ...extra,
  }
}

function lote(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    tipo: 'COMPRA',
    data: '2026-01-12',
    fornecedorId: FORNECEDOR,
    obs: null,
    itens: [item()],
    ...extra,
  }
}

function caminhos(r: { error?: { issues: { path: PropertyKey[] }[] } }): string[] {
  return (r.error?.issues ?? []).map((i) => i.path.join('.'))
}

describe('loteItemEntradaSchema', () => {
  it('aceita item de compra e item com códigos do acervo', () => {
    expect(loteItemEntradaSchema.safeParse(item()).success).toBe(true)
    const r = loteItemEntradaSchema.parse(item({ codigos: ['ac-0412', ' ac-0413 '], qtd: 2 }))
    expect(r.codigos).toEqual(['AC-0412', 'AC-0413'])
  })

  it('rastreioEsperado é obrigatório e só aceita os dois rastreios', () => {
    const semCampo: Record<string, unknown> = item()
    delete semCampo.rastreioEsperado
    expect(caminhos(loteItemEntradaSchema.safeParse(semCampo))).toEqual(['rastreioEsperado'])
    expect(loteItemEntradaSchema.safeParse(item({ rastreioEsperado: 'OUTRO' })).success).toBe(false)
    expect(loteItemEntradaSchema.safeParse(item({ rastreioEsperado: 'QUANTIDADE' })).success).toBe(
      true,
    )
  })

  it('exige um código para cada peça, com a mensagem do plano', () => {
    const r = loteItemEntradaSchema.safeParse(item({ codigos: ['AC-0412'], qtd: 2 }))
    expect(r.success).toBe(false)
    expect(caminhos(r)).toEqual(['codigos'])
    expect(r.error?.issues[0]?.message).toBe('Informe um código para cada peça')
  })

  it('acusa código repetido no item, no índice repetido', () => {
    const r = loteItemEntradaSchema.safeParse(item({ codigos: ['AC-0412', 'ac-0412'], qtd: 2 }))
    expect(caminhos(r)).toEqual(['codigos.1'])
  })

  it('recusa código no formato reservado', () => {
    const r = loteItemEntradaSchema.safeParse(item({ codigos: ['B0000018'], qtd: 1 }))
    expect(r.success).toBe(false)
    expect(caminhos(r)).toEqual(['codigos.0'])
  })

  it('limita quantidade, custo e códigos', () => {
    expect(loteItemEntradaSchema.safeParse(item({ qtd: 0 })).success).toBe(false)
    expect(loteItemEntradaSchema.safeParse(item({ qtd: 5001 })).success).toBe(false)
    expect(loteItemEntradaSchema.safeParse(item({ qtd: 5000 })).success).toBe(true)
    expect(loteItemEntradaSchema.safeParse(item({ custoUnit: -1 })).success).toBe(false)
    expect(loteItemEntradaSchema.safeParse(item({ custoUnit: null })).success).toBe(true)
    const codigos = Array.from({ length: 501 }, (_, i) => `AC-${i + 1000}`)
    expect(loteItemEntradaSchema.safeParse(item({ codigos, qtd: 501 })).success).toBe(false)
  })

  it('correção de baixa de peça com etiqueta vale para uma peça só', () => {
    expect(loteItemEntradaSchema.safeParse(item({ corrigeBaixaId: BAIXA, qtd: 1 })).success).toBe(
      true,
    )
    const r = loteItemEntradaSchema.safeParse(item({ corrigeBaixaId: BAIXA, qtd: 2 }))
    expect(caminhos(r)).toEqual(['qtd'])
  })

  it('correção de baixa de peça por quantidade aceita mais de uma (o teto é a baixa, no motor)', () => {
    const r = loteItemEntradaSchema.safeParse(
      item({ corrigeBaixaId: BAIXA, qtd: 3, rastreioEsperado: 'QUANTIDADE' }),
    )
    expect(r.success).toBe(true)
  })
})

describe('criarLoteSchema', () => {
  it('aceita compra com fornecedor e acervo sem fornecedor', () => {
    expect(criarLoteSchema.safeParse(lote()).success).toBe(true)
    const legado = lote({
      tipo: 'LEGADO',
      fornecedorId: null,
      itens: [item({ condicao: 'USADA', codigos: ['AC-0412', 'AC-0413'] })],
    })
    expect(criarLoteSchema.safeParse(legado).success).toBe(true)
  })

  it('exige pelo menos um item e no máximo 100', () => {
    const vazio = criarLoteSchema.safeParse(lote({ itens: [] }))
    expect(vazio.success).toBe(false)
    expect(vazio.error?.issues[0]?.message).toBe('Adicione pelo menos uma peça')
    expect(
      criarLoteSchema.safeParse(lote({ itens: Array.from({ length: 100 }, () => item()) })).success,
    ).toBe(true)
    expect(
      criarLoteSchema.safeParse(lote({ itens: Array.from({ length: 101 }, () => item()) })).success,
    ).toBe(false)
  })

  it('recusa data futura e data que não existe', () => {
    const amanha = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10)
    const r = criarLoteSchema.safeParse(lote({ data: amanha }))
    expect(r.success).toBe(false)
    expect(caminhos(r)).toEqual(['data'])
    expect(criarLoteSchema.safeParse(lote({ data: hojeNoFuso() })).success).toBe(true)
    expect(criarLoteSchema.safeParse(lote({ data: '2026-02-30' })).success).toBe(false)
  })

  it('acusa código repetido entre itens no segundo item', () => {
    const r = criarLoteSchema.safeParse(
      lote({
        tipo: 'LEGADO',
        fornecedorId: null,
        itens: [
          item({ condicao: 'USADA', codigos: ['AC-0412', 'AC-0413'] }),
          item({ condicao: 'USADA', codigos: ['AC-0500', 'ac-0413'] }),
        ],
      }),
    )
    expect(r.success).toBe(false)
    expect(caminhos(r)).toEqual(['itens.1.codigos.1'])
    expect(r.error?.issues[0]?.message).toBe('Código repetido neste lote')
  })

  it('compra não aceita códigos nem correção de baixa; acervo não tem fornecedor', () => {
    const compra = criarLoteSchema.safeParse(lote({ itens: [item({ codigos: ['AC-1', 'AC-2'] })] }))
    expect(caminhos(compra)).toEqual(['itens.0.codigos'])
    const correcao = criarLoteSchema.safeParse(
      lote({ itens: [item({ corrigeBaixaId: BAIXA, qtd: 1 })] }),
    )
    expect(caminhos(correcao)).toEqual(['itens.0.corrigeBaixaId'])
    const legado = criarLoteSchema.safeParse(
      lote({ tipo: 'LEGADO', itens: [item({ condicao: 'USADA' })] }),
    )
    expect(caminhos(legado)).toEqual(['fornecedorId'])
  })

  it('transforma observação vazia em null', () => {
    expect(criarLoteSchema.parse(lote({ obs: '   ' })).obs).toBeNull()
    expect(criarLoteSchema.parse(lote({ obs: ' nota 12 ' })).obs).toBe('nota 12')
    expect(criarLoteSchema.safeParse(lote({ obs: 'x'.repeat(501) })).success).toBe(false)
  })
})

describe('importarLoteQuerySchema', () => {
  it('valida os campos do lote que vêm na query', () => {
    const r = importarLoteQuerySchema.parse({
      tipo: 'LEGADO',
      data: '2026-01-12',
      localPadraoId: LOCAL,
      arquivoNome: 'acervo.csv',
    })
    expect(r).toMatchObject({ tipo: 'LEGADO', localPadraoId: LOCAL })
    expect(importarLoteQuerySchema.safeParse({ tipo: 'COMPRA' }).success).toBe(false)
    expect(importarLoteQuerySchema.safeParse({ tipo: 'COMPRA', data: '2999-01-01' }).success).toBe(
      false,
    )
  })
})
