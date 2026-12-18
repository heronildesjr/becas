import { describe, expect, it } from 'vitest'
import type { Local } from '@becas/shared'
import {
  FILTROS_UNIDADES,
  contarFiltrosDoPopover,
  filtrosSaneados,
  paramsDeFiltros,
  selosDeFiltros,
} from './filtros-unidades'

const LOCAL: Local = {
  id: '00000000-0000-4000-8000-000000000001',
  paiId: null,
  nome: 'Arara A',
  tipo: 'ARARA',
  ativo: true,
  ativoEfetivo: true,
  caminho: ['Sala do acervo', 'Arara A'],
  nivel: 2,
  unidades: 0,
  pecas: 0,
  criadoEm: '2026-12-01T10:00:00.000Z',
}

describe('filtros de unidades na URL', () => {
  it('cobre tipo, modelo, tamanho, cor, condição, status e local, mais lote e reavaliação', () => {
    expect([...FILTROS_UNIDADES]).toEqual([
      'tipoPecaId',
      'modeloId',
      'tamanhoId',
      'cor',
      'condicao',
      'status',
      'localId',
      'loteId',
      'reavaliacao',
    ])
  })

  it('só os filtros com valor vão para a API', () => {
    expect(
      paramsDeFiltros({ condicao: 'USADA', cor: '', status: 'BAIXADA', desconhecido: 'x' }),
    ).toEqual({ condicao: 'USADA', status: 'BAIXADA' })
  })

  it('"só pendentes" só vale ligado', () => {
    expect(paramsDeFiltros({ reavaliacao: 'true' })).toEqual({ reavaliacao: 'true' })
    expect(paramsDeFiltros({ reavaliacao: 'false' })).toEqual({})
  })

  it('condição ou status inventados na URL são descartados', () => {
    expect(filtrosSaneados({ condicao: 'QUEBRADA', status: 'SUMIDA', cor: 'Preto' })).toEqual({
      cor: 'Preto',
    })
    expect(filtrosSaneados({ condicao: 'NOVA', status: 'EM_USO' })).toEqual({
      condicao: 'NOVA',
      status: 'EM_USO',
    })
  })

  it('o contador do popover soma modelo, tamanho, cor, local e pendentes (a barra não conta)', () => {
    expect(contarFiltrosDoPopover({})).toBe(0)
    expect(
      contarFiltrosDoPopover({
        tipoPecaId: 'a',
        status: 'EM_USO',
        modeloId: 'b',
        cor: 'Preto',
        localId: LOCAL.id,
        reavaliacao: 'true',
      }),
    ).toBe(4)
  })
})

describe('selosDeFiltros', () => {
  it('mostra lote (com número), local (com caminho) e pendentes, cada um removível', () => {
    const selos = selosDeFiltros(
      { loteId: 'x', localId: LOCAL.id, reavaliacao: 'true' },
      { locais: [LOCAL], numeroDoLote: 4 },
    )
    expect(selos.map((s) => s.rotulo)).toEqual([
      'Lote 4',
      'Local: Sala do acervo > Arara A',
      'Só pendentes de reavaliação',
    ])
    expect(selos[0]?.remover).toBe('Remover o filtro: Lote 4')
    expect(selos.map((s) => s.chave)).toEqual(['loteId', 'localId', 'reavaliacao'])
  })

  it('sem o número do lote ou com local desconhecido, usa texto genérico', () => {
    const selos = selosDeFiltros({ loteId: 'x', localId: 'y' }, { locais: [] })
    expect(selos.map((s) => s.rotulo)).toEqual(['Lote', 'Local: escolhido'])
  })

  it('sem filtros ligados, nenhum selo', () => {
    expect(selosDeFiltros({ status: 'EM_USO' }, { locais: [] })).toEqual([])
  })
})
