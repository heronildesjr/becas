import { describe, expect, it } from 'vitest'
import type { ContagemResumo } from '@becas/shared'
import {
  descreverEscopo,
  descreverProgresso,
  divergenciasDaLista,
  estaCega,
  locaisDaContagem,
  progressoDaLista,
} from './contagens'
import type { Local } from '@becas/shared'

const LOCAL = { id: '0190f3c2-8a4e-7b1a-9c3d-2f6e5a4b3c21', caminho: 'Sala do acervo > Arara A' }
const TIPO = { id: '0190f3c2-8a4e-7b1a-9c3d-2f6e5a4b3c22', nome: 'Faixa' }

function resumo(parcial: Partial<ContagemResumo>): ContagemResumo {
  return {
    id: '0190f3c2-8a4e-7b1a-9c3d-2f6e5a4b3c23',
    numero: 4,
    status: 'ABERTA',
    escopo: { local: LOCAL, tipoPeca: null },
    cega: true,
    abertaEm: '2026-12-18T13:00:00.000Z',
    abertaPor: { id: '0190f3c2-8a4e-7b1a-9c3d-2f6e5a4b3c24', nome: 'Ana' },
    ...parcial,
  }
}

describe('descreverEscopo', () => {
  it('local, tipo e os dois juntos', () => {
    expect(descreverEscopo({ local: LOCAL, tipoPeca: null })).toBe('Sala do acervo > Arara A')
    expect(descreverEscopo({ local: null, tipoPeca: TIPO })).toBe('Faixa, em todo o almoxarifado')
    expect(descreverEscopo({ local: LOCAL, tipoPeca: TIPO })).toBe(
      'Sala do acervo > Arara A, só Faixa',
    )
  })
})

describe('estaCega', () => {
  it('só a aberta e cega esconde números', () => {
    expect(estaCega({ status: 'ABERTA', cega: true })).toBe(true)
    expect(estaCega({ status: 'ABERTA', cega: false })).toBe(false)
    expect(estaCega({ status: 'EM_REVISAO', cega: true })).toBe(false)
  })
})

describe('descreverProgresso', () => {
  it('na cega aberta só os numeradores', () => {
    expect(descreverProgresso({ unidadesLidas: 5, baldesContados: 1 })).toBe(
      '5 peças lidas, 1 grupo contado',
    )
  })

  it('fora da cega, com o esperado e os encontrados', () => {
    expect(
      descreverProgresso({
        unidadesLidas: 3,
        baldesContados: 1,
        unidadesEsperadas: 12,
        baldesEsperados: 4,
        encontrados: 2,
      }),
    ).toBe('3 de 12 peças lidas, 1 de 4 grupos contados, 2 encontrados fora do previsto')
  })

  it('zero encontrados não aparece', () => {
    expect(
      descreverProgresso({
        unidadesLidas: 0,
        baldesContados: 0,
        unidadesEsperadas: 1,
        baldesEsperados: 0,
        encontrados: 0,
      }),
    ).toBe('0 de 1 peça lida, 0 de 0 grupos contados')
  })
})

describe('progressoDaLista e divergenciasDaLista', () => {
  it('sem progresso (cega aberta) explica por quê', () => {
    expect(progressoDaLista(resumo({}))).toBe('Contagem cega: números só depois de encerrar')
    expect(divergenciasDaLista(resumo({}))).toBe('-')
  })

  it('com números', () => {
    const r = resumo({
      status: 'EM_REVISAO',
      progresso: { unidadesLidas: 2, baldesContados: 0, unidadesEsperadas: 2, baldesEsperados: 0 },
      divergencias: 0,
    })
    expect(progressoDaLista(r)).toBe('2 de 2 peças lidas, 0 de 0 grupos contados')
    expect(divergenciasDaLista(r)).toBe('Nenhuma')
    expect(divergenciasDaLista({ ...r, divergencias: 3 })).toBe('3')
  })
})

describe('locaisDaContagem', () => {
  function local(id: string, paiId: string | null, ativoEfetivo = true): Local {
    return {
      id,
      paiId,
      nome: id,
      tipo: 'SALA',
      ativo: ativoEfetivo,
      ativoEfetivo,
      caminho: [id],
      nivel: 0,
      unidades: 0,
      pecas: 0,
      criadoEm: '2026-12-18T13:00:00.000Z',
    }
  }
  const locais = [
    local('sala', null),
    local('arara', 'sala'),
    local('caixa', 'arara', false),
    local('outra', null),
  ]

  it('com local no escopo: o ramo, só os ativos', () => {
    const escopo = { local: { id: 'arara', caminho: 'sala > arara' }, tipoPeca: null }
    expect(locaisDaContagem(escopo, locais).map((l) => l.id)).toEqual(['arara'])
  })

  it('só de tipo: qualquer local ativo', () => {
    const escopo = { local: null, tipoPeca: TIPO }
    expect(locaisDaContagem(escopo, locais).map((l) => l.id)).toEqual(['sala', 'arara', 'outra'])
  })
})
