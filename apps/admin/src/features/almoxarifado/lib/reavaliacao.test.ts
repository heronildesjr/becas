import { describe, expect, it } from 'vitest'
import type { Condicao, StatusUnidade } from '@becas/shared'
import {
  descreverFila,
  descreverLimiar,
  descreverPendentes,
  podeReavaliar,
  vizinhoNaFila,
} from './reavaliacao'

describe('descreverLimiar', () => {
  it('diz quantos usos a peça passou', () => {
    expect(descreverLimiar(10)).toBe('Passou de 10 usos')
    expect(descreverLimiar(1)).toBe('Passou de 1 uso')
    expect(descreverLimiar(null)).toBe('Aguarda reavaliação')
  })
})

describe('vizinhoNaFila', () => {
  const fila = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
  it('a seguinte; no fim, a anterior', () => {
    expect(vizinhoNaFila(fila, 'a')).toBe('b')
    expect(vizinhoNaFila(fila, 'b')).toBe('c')
    expect(vizinhoNaFila(fila, 'c')).toBe('b')
  })

  it('sozinha ou ausente não tem vizinho', () => {
    expect(vizinhoNaFila([{ id: 'a' }], 'a')).toBeNull()
    expect(vizinhoNaFila(fila, 'x')).toBeNull()
  })
})

describe('podeReavaliar', () => {
  const peca = (status: StatusUnidade, condicao: Condicao = 'USADA') => ({
    condicao,
    status,
    local:
      status === 'DISPONIVEL' || status === 'SEPARADA'
        ? { id: '00000000-0000-4000-8000-0000000000a1', caminho: 'Sala' }
        : null,
    reavaliacao: { pendente: true, limiar: 10 },
  })

  it('no almoxarifado, na higienização e na manutenção', () => {
    expect(podeReavaliar(peca('DISPONIVEL'), 'ALMOXARIFE')).toBe(true)
    expect(podeReavaliar(peca('HIGIENIZACAO'), 'ADMIN')).toBe(true)
    expect(podeReavaliar(peca('MANUTENCAO'), 'ALMOXARIFE')).toBe(true)
  })

  it('em uso e separada esperam a volta', () => {
    expect(podeReavaliar(peca('EM_USO'), 'ALMOXARIFE')).toBe(false)
    expect(podeReavaliar(peca('SEPARADA'), 'ALMOXARIFE')).toBe(false)
  })

  it('atendente não opera', () => {
    expect(podeReavaliar(peca('DISPONIVEL'), 'ATENDENTE')).toBe(false)
  })

  it('peça já na pior condição ainda pode manter a condição', () => {
    expect(podeReavaliar(peca('DISPONIVEL', 'INSERVIVEL'), 'ALMOXARIFE')).toBe(true)
  })
})

describe('descreverPendentes', () => {
  it('frases no singular e no plural', () => {
    expect(descreverPendentes(0)).toBe('Nenhuma peça esperando reavaliação')
    expect(descreverPendentes(1)).toBe('1 peça esperando reavaliação')
    expect(descreverPendentes(3)).toBe('3 peças esperando reavaliação')
  })
})

describe('descreverFila', () => {
  it('sem busca é a contagem do menu', () => {
    expect(descreverFila(2, 2, false)).toBe('2 peças esperando reavaliação')
    expect(descreverFila(0, 0, false)).toBe('Nenhuma peça esperando reavaliação')
  })

  it('busca que zera a lista não diz que a fila está vazia', () => {
    expect(descreverFila(1, 0, true)).toBe('1 peça esperando reavaliação. Nenhuma com esta busca.')
    expect(descreverFila(3, 2, true)).toBe('3 peças esperando reavaliação. 2 com esta busca.')
  })
})
