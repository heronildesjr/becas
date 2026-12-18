import { describe, expect, it } from 'vitest'
import {
  MOTIVO_AGUARDANDO_APROVACAO,
  acoesDaContagem,
  avisoDaContagem,
  motivoParaNaoEncerrar,
  motivoSemDivergencias,
} from './acoes-contagem'

const nomes = (lista: ReturnType<typeof acoesDaContagem>) => lista.map((a) => a.acao)

describe('acoesDaContagem', () => {
  it('aberta: Encerrar em destaque e Cancelar no fim', () => {
    const acoes = acoesDaContagem('ABERTA', 'ALMOXARIFE')
    expect(nomes(acoes)).toEqual(['encerrar', 'cancelar'])
    expect(acoes[0]?.destaque).toBe(true)
    expect(acoes.every((a) => a.habilitada)).toBe(true)
  })

  it('em revisão: o ADMIN aprova', () => {
    const acoes = acoesDaContagem('EM_REVISAO', 'ADMIN')
    expect(nomes(acoes)).toEqual(['aprovar', 'reabrir', 'cancelar'])
    expect(acoes[0]).toMatchObject({ destaque: true, habilitada: true, motivo: null })
  })

  it('em revisão: o almoxarife não vê Aprovar; Reabrir em destaque e a linha de status', () => {
    const acoes = acoesDaContagem('EM_REVISAO', 'ALMOXARIFE')
    expect(nomes(acoes)).toEqual(['reabrir', 'cancelar'])
    expect(acoes[0]?.destaque).toBe(true)
    expect(avisoDaContagem('EM_REVISAO', 'ALMOXARIFE')).toBe(MOTIVO_AGUARDANDO_APROVACAO)
    expect(avisoDaContagem('EM_REVISAO', 'ADMIN')).toBeNull()
    expect(avisoDaContagem('ABERTA', 'ALMOXARIFE')).toBeNull()
  })

  it('o cancelar diz o que cancela', () => {
    expect(acoesDaContagem('ABERTA', 'ADMIN').at(-1)?.rotulo).toBe('Cancelar contagem')
  })

  it('aprovada e cancelada não têm ação; o atendente não conta', () => {
    expect(acoesDaContagem('APROVADA', 'ADMIN')).toEqual([])
    expect(acoesDaContagem('CANCELADA', 'ADMIN')).toEqual([])
    expect(acoesDaContagem('ABERTA', 'ATENDENTE')).toEqual([])
  })
})

describe('motivoParaNaoEncerrar', () => {
  it('leitura na fila vem antes de número sem salvar; sem nada pendente, encerra', () => {
    expect(motivoParaNaoEncerrar(2, 1)).toBe('Aguarde o fim das leituras: 2 ainda vão ao servidor.')
    expect(motivoParaNaoEncerrar(0, 1)).toContain('1 grupo digitado sem salvar')
    expect(motivoParaNaoEncerrar(0, 0)).toBeNull()
  })
})

describe('motivoSemDivergencias', () => {
  it('explica a aba vazia na aberta e na cancelada', () => {
    expect(motivoSemDivergencias('ABERTA')).toBe('Encerre a contagem para ver as divergências.')
    expect(motivoSemDivergencias('CANCELADA')).toContain('nada foi ajustado')
    expect(motivoSemDivergencias('EM_REVISAO')).toBeNull()
    expect(motivoSemDivergencias('APROVADA')).toBeNull()
  })
})
