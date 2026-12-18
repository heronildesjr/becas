import { describe, expect, it } from 'vitest'
import {
  chaveDaOrigem,
  codigosNaoEncontrados,
  emBlocos,
  lerOrigem,
  origemTemConsulta,
} from './etiquetas-origem'

const LOTE = '00000000-0000-4000-8000-0000000000a1'
const LOCAL = '00000000-0000-4000-8000-0000000000a2'
const q = (texto: string) => new URLSearchParams(texto)

describe('lerOrigem', () => {
  it('loteId válido vence tudo', () => {
    expect(lerOrigem(q(`loteId=${LOTE}&codigos=B0000018`))).toEqual({ tipo: 'lote', loteId: LOTE })
  })

  it('loteId que não é uuid é ignorado', () => {
    expect(lerOrigem(q('loteId=abc&codigos=b0000018'))).toEqual({
      tipo: 'codigos',
      codigos: ['B0000018'],
    })
  })

  it('códigos: normaliza, tira vazios e repetidos e mantém a ordem', () => {
    expect(lerOrigem(q('codigos=b0000018, AC-0412,,b0000018'))).toEqual({
      tipo: 'codigos',
      codigos: ['B0000018', 'AC-0412'],
    })
  })

  it('no máximo 500 códigos', () => {
    const muitos = Array.from({ length: 600 }, (_, i) => `AC-${i + 100}`).join(',')
    const origem = lerOrigem(q(`codigos=${muitos}`))
    expect(origem.tipo === 'codigos' && origem.codigos.length).toBe(500)
  })

  it('sem nada, filtros vazios; filtros válidos entram e inválidos saem', () => {
    expect(lerOrigem(q(''))).toEqual({ tipo: 'filtros' })
    expect(lerOrigem(q(`localId=${LOCAL}&status=DISPONIVEL&tipoPecaId=x`))).toEqual({
      tipo: 'filtros',
      localId: LOCAL,
      status: 'DISPONIVEL',
    })
    expect(lerOrigem(q('status=INVENTADO'))).toEqual({ tipo: 'filtros' })
  })
})

describe('origemTemConsulta', () => {
  it('lote e códigos sempre buscam; filtros só com algum critério', () => {
    expect(origemTemConsulta({ tipo: 'lote', loteId: LOTE })).toBe(true)
    expect(origemTemConsulta({ tipo: 'codigos', codigos: ['A'] })).toBe(true)
    expect(origemTemConsulta({ tipo: 'filtros' })).toBe(false)
    expect(origemTemConsulta({ tipo: 'filtros', localId: LOCAL })).toBe(true)
  })
})

describe('emBlocos', () => {
  it('quebra em blocos de 100 por padrão', () => {
    const lista = Array.from({ length: 250 }, (_, i) => i)
    expect(emBlocos(lista).map((b) => b.length)).toEqual([100, 100, 50])
    expect(emBlocos([])).toEqual([])
    expect(emBlocos([1, 2, 3], 2)).toEqual([[1, 2], [3]])
  })
})

describe('codigosNaoEncontrados', () => {
  it('devolve o que foi pedido e não veio', () => {
    expect(codigosNaoEncontrados(['A', 'B', 'C'], [{ codigo: 'B' }])).toEqual(['A', 'C'])
  })
})

describe('chaveDaOrigem', () => {
  it('origens iguais têm a mesma chave', () => {
    expect(chaveDaOrigem({ tipo: 'lote', loteId: LOTE })).toBe(
      chaveDaOrigem({ tipo: 'lote', loteId: LOTE }),
    )
  })
})
