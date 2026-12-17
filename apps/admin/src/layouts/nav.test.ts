import { House, UsersRound } from 'lucide-react'
import { describe, expect, it } from 'vitest'
import { SECOES_NAV, filtrarPorPapel, grupoDaRota, itemDaRota, type SecaoNav } from './nav'

describe('filtrarPorPapel', () => {
  it('ADMIN enxerga Início e Usuários', () => {
    const itens = filtrarPorPapel(SECOES_NAV, 'ADMIN').flatMap((s) => s.itens.map((i) => i.to))
    expect(itens).toEqual(['/', '/usuarios'])
  })

  it.each(['ALMOXARIFE', 'ATENDENTE'] as const)('%s não enxerga Administração', (papel) => {
    const secoes = filtrarPorPapel(SECOES_NAV, papel)
    expect(secoes.map((s) => s.key)).toEqual(['geral'])
  })

  it('não altera a lista original', () => {
    filtrarPorPapel(SECOES_NAV, 'ATENDENTE')
    expect(SECOES_NAV).toHaveLength(2)
  })
})

describe('grupoDaRota', () => {
  it('encontra o grupo pelo caminho', () => {
    expect(grupoDaRota(SECOES_NAV, '/usuarios')).toBe('administracao')
    expect(grupoDaRota(SECOES_NAV, '/usuarios/123')).toBe('administracao')
    expect(grupoDaRota(SECOES_NAV, '/')).toBe('geral')
  })

  it('rota desconhecida não pertence a grupo', () => {
    expect(grupoDaRota(SECOES_NAV, '/nada')).toBeUndefined()
  })

  it('o caminho mais longo vence', () => {
    const secoes: SecaoNav[] = [
      { key: 'a', label: 'A', itens: [{ to: '/estoque', label: 'Estoque', icon: House }] },
      {
        key: 'b',
        label: 'B',
        itens: [{ to: '/estoque/locais', label: 'Locais', icon: UsersRound }],
      },
    ]
    expect(grupoDaRota(secoes, '/estoque/locais/7')).toBe('b')
    expect(grupoDaRota(secoes, '/estoque/unidades')).toBe('a')
  })

  it('item com end só casa na rota exata e tambem amplia o alcance', () => {
    const secoes: SecaoNav[] = [
      {
        key: 'a',
        label: 'A',
        itens: [{ to: '/pedidos', label: 'Pedidos', icon: House, end: true, tambem: ['/hoje'] }],
      },
    ]
    expect(itemDaRota(secoes, '/pedidos/1')).toBeUndefined()
    expect(itemDaRota(secoes, '/hoje')?.to).toBe('/pedidos')
  })
})
