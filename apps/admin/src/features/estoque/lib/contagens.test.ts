import { describe, expect, it } from 'vitest'
import type { ContagemResumo } from '@becas/shared'
import {
  descreverEscopo,
  descreverProgresso,
  divergenciasDaLista,
  estaCega,
  locaisDaContagem,
  progressoCurto,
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

  it('fora da cega: numerador só com o esperado, encontrados à parte (F3-INVENTARIO-01)', () => {
    expect(
      descreverProgresso({
        unidadesLidas: 10,
        baldesContados: 1,
        unidadesEsperadas: 15,
        baldesEsperados: 4,
        encontrados: 2,
        unidadesEsperadasLidas: 9,
        baldesEsperadosContados: 0,
        unidadesEncontradas: 1,
        baldesEncontrados: 1,
      }),
    ).toBe(
      '9 de 15 peças esperadas lidas, 0 de 4 grupos contados, 1 peça e 1 grupo encontrados fora do previsto',
    )
  })

  it('sem nada esperado de um tipo, não escreve "de 0" (F3-B-07)', () => {
    expect(
      descreverProgresso({
        unidadesLidas: 0,
        baldesContados: 1,
        unidadesEsperadas: 1,
        baldesEsperados: 0,
        encontrados: 1,
        unidadesEsperadasLidas: 0,
        baldesEsperadosContados: 0,
        unidadesEncontradas: 0,
        baldesEncontrados: 1,
      }),
    ).toBe('0 de 1 peça esperada lida, 1 grupo encontrado fora do previsto')
  })

  it('curto, para a lista', () => {
    expect(
      progressoCurto({
        unidadesLidas: 10,
        baldesContados: 2,
        unidadesEsperadas: 15,
        baldesEsperados: 11,
        unidadesEsperadasLidas: 9,
        baldesEsperadosContados: 2,
        unidadesEncontradas: 1,
        baldesEncontrados: 0,
      }),
    ).toBe('9/15 peças · 2/11 grupos · 1 fora do previsto')
  })
})

describe('progressoDaLista e divergenciasDaLista', () => {
  it('sem progresso (cega aberta) explica por quê', () => {
    expect(progressoDaLista(resumo({}))).toBe('Cega: números depois de encerrar')
    expect(divergenciasDaLista(resumo({}))).toBe('-')
  })

  it('com números', () => {
    const r = resumo({
      status: 'EM_REVISAO',
      progresso: { unidadesLidas: 2, baldesContados: 0, unidadesEsperadas: 2, baldesEsperados: 0 },
      divergencias: 0,
    })
    expect(progressoDaLista(r)).toBe('2/2 peças')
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
