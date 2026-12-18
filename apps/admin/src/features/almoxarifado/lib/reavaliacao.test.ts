import { describe, expect, it } from 'vitest'
import type { Condicao, StatusUnidade } from '@becas/shared'
import {
  contagemCurta,
  descreverLimiar,
  descreverPendentes,
  nomeDoItemComContagem,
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

describe('contagem do menu', () => {
  it('frases no singular e no plural', () => {
    expect(descreverPendentes(0)).toBe('Nenhuma peça esperando reavaliação')
    expect(descreverPendentes(1)).toBe('1 peça esperando reavaliação')
    expect(descreverPendentes(3)).toBe('3 peças esperando reavaliação')
  })

  it('o nome acessível leva a contagem por extenso', () => {
    expect(nomeDoItemComContagem('Reavaliação', 0)).toBe('Reavaliação')
    expect(nomeDoItemComContagem('Reavaliação', 1)).toBe('Reavaliação, 1 pendente')
    expect(nomeDoItemComContagem('Reavaliação', 250)).toBe('Reavaliação, 250 pendentes')
  })

  it('acima de 99 mostra 99+', () => {
    expect(contagemCurta(7)).toBe('7')
    expect(contagemCurta(99)).toBe('99')
    expect(contagemCurta(100)).toBe('99+')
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
