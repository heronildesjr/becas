import { House, UsersRound } from 'lucide-react'
import { describe, expect, it } from 'vitest'
import {
  LIMITE_ITENS_SEM_RECOLHER,
  SECOES_NAV,
  deveRecolherGrupos,
  filtrarPorPapel,
  grupoDaRota,
  itemDaRota,
  type SecaoNav,
} from './nav'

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

describe('deveRecolherGrupos', () => {
  const secaoCom = (quantidade: number): SecaoNav => ({
    key: 'g',
    label: 'G',
    itens: Array.from({ length: quantidade }, (_, i) => ({
      to: `/g/${i}`,
      label: `Item ${i}`,
      icon: House,
    })),
  })

  it('menu pequeno mantém os grupos abertos', () => {
    expect(deveRecolherGrupos(SECOES_NAV)).toBe(false)
    expect(deveRecolherGrupos([secaoCom(LIMITE_ITENS_SEM_RECOLHER)])).toBe(false)
  })

  it('soma os itens de todas as seções e recolhe só acima do limite', () => {
    expect(deveRecolherGrupos([secaoCom(3), secaoCom(3)])).toBe(false)
    expect(deveRecolherGrupos([secaoCom(4), secaoCom(3)])).toBe(true)
  })
})
