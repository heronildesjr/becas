import { describe, expect, it } from 'vitest'
import { MOTIVO_SO_ADMIN_APROVA, acoesDaContagem, motivoSemDivergencias } from './acoes-contagem'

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

  it('em revisão: o almoxarife vê Aprovar desabilitado com o motivo escrito', () => {
    const [aprovar] = acoesDaContagem('EM_REVISAO', 'ALMOXARIFE')
    expect(aprovar).toMatchObject({
      acao: 'aprovar',
      habilitada: false,
      motivo: MOTIVO_SO_ADMIN_APROVA,
    })
  })

  it('aprovada e cancelada não têm ação; o atendente não conta', () => {
    expect(acoesDaContagem('APROVADA', 'ADMIN')).toEqual([])
    expect(acoesDaContagem('CANCELADA', 'ADMIN')).toEqual([])
    expect(acoesDaContagem('ABERTA', 'ATENDENTE')).toEqual([])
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
