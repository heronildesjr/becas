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
  const CATALOGO = [
    '/catalogo/grades',
    '/catalogo/tipos',
    '/catalogo/modelos',
    '/catalogo/variantes',
    '/catalogo/kits',
  ]
  const ALMOXARIFADO_COMPLETO = [
    '/almoxarifado/unidades',
    '/almoxarifado/saldos',
    '/almoxarifado/movimentacao',
    '/almoxarifado/entradas',
    '/almoxarifado/locais',
    '/almoxarifado/fornecedores',
    '/almoxarifado/reavaliacao',
    '/almoxarifado/etiquetas',
  ]
  const ALMOXARIFADO_DO_ATENDENTE = [
    '/almoxarifado/unidades',
    '/almoxarifado/saldos',
    '/almoxarifado/locais',
  ]

  const ESTOQUE_COMPLETO = ['/estoque/painel', '/estoque/inventarios', '/estoque/alertas']

  const rotasDe = (papel: 'ADMIN' | 'ALMOXARIFE' | 'ATENDENTE') =>
    filtrarPorPapel(SECOES_NAV, papel).flatMap((s) => s.itens.map((i) => i.to))

  it('ADMIN enxerga 18 itens na ordem: Início, catálogo, almoxarifado, estoque e Usuários', () => {
    const itens = rotasDe('ADMIN')
    expect(itens).toEqual([
      '/',
      ...CATALOGO,
      ...ALMOXARIFADO_COMPLETO,
      ...ESTOQUE_COMPLETO,
      '/usuarios',
    ])
    expect(itens).toHaveLength(18)
  })

  it('ALMOXARIFE enxerga 17 itens: tudo menos Administração', () => {
    const secoes = filtrarPorPapel(SECOES_NAV, 'ALMOXARIFE')
    expect(secoes.map((s) => s.key)).toEqual(['geral', 'catalogo', 'almoxarifado', 'estoque'])
    expect(rotasDe('ALMOXARIFE')).toEqual([
      '/',
      ...CATALOGO,
      ...ALMOXARIFADO_COMPLETO,
      ...ESTOQUE_COMPLETO,
    ])
    expect(rotasDe('ALMOXARIFE')).toHaveLength(17)
  })

  it('ATENDENTE enxerga 10 itens: leitura do almoxarifado e o painel de estoque', () => {
    const secoes = filtrarPorPapel(SECOES_NAV, 'ATENDENTE')
    expect(secoes.map((s) => s.key)).toEqual(['geral', 'catalogo', 'almoxarifado', 'estoque'])
    expect(rotasDe('ATENDENTE')).toEqual([
      '/',
      ...CATALOGO,
      ...ALMOXARIFADO_DO_ATENDENTE,
      '/estoque/painel',
    ])
    expect(rotasDe('ATENDENTE')).toHaveLength(10)
  })

  it('só Reavaliação e Alertas levam contador, e o atendente não enxerga nenhum dos dois', () => {
    const comContador = (papel: 'ADMIN' | 'ALMOXARIFE' | 'ATENDENTE') =>
      filtrarPorPapel(SECOES_NAV, papel)
        .flatMap((s) => s.itens)
        .filter((i) => i.contador !== undefined)
        .map((i) => i.to)
    expect(comContador('ADMIN')).toEqual(['/almoxarifado/reavaliacao', '/estoque/alertas'])
    expect(comContador('ALMOXARIFE')).toEqual(['/almoxarifado/reavaliacao', '/estoque/alertas'])
    expect(comContador('ATENDENTE')).toEqual([])
  })

  it('Grades vem antes de Tipos de peça (o tipo depende da grade)', () => {
    const catalogo = SECOES_NAV.find((s) => s.key === 'catalogo')
    expect(catalogo?.itens.map((i) => i.label).slice(0, 2)).toEqual(['Grades', 'Tipos de peça'])
  })

  it('o grupo Estoque vem depois de Almoxarifado e antes de Administração', () => {
    expect(SECOES_NAV.map((s) => s.key)).toEqual([
      'geral',
      'catalogo',
      'almoxarifado',
      'estoque',
      'administracao',
    ])
  })

  it('não altera a lista original', () => {
    filtrarPorPapel(SECOES_NAV, 'ATENDENTE')
    expect(SECOES_NAV).toHaveLength(5)
  })
})

describe('grupoDaRota', () => {
  it('encontra o grupo pelo caminho', () => {
    expect(grupoDaRota(SECOES_NAV, '/usuarios')).toBe('administracao')
    expect(grupoDaRota(SECOES_NAV, '/usuarios/123')).toBe('administracao')
    expect(grupoDaRota(SECOES_NAV, '/')).toBe('geral')
    expect(grupoDaRota(SECOES_NAV, '/catalogo/kits/123')).toBe('catalogo')
    expect(grupoDaRota(SECOES_NAV, '/catalogo/kits/novo')).toBe('catalogo')
    expect(grupoDaRota(SECOES_NAV, '/almoxarifado/unidades/123')).toBe('almoxarifado')
    expect(grupoDaRota(SECOES_NAV, '/almoxarifado/entradas/nova')).toBe('almoxarifado')
    expect(grupoDaRota(SECOES_NAV, '/estoque/inventarios/123')).toBe('estoque')
    expect(grupoDaRota(SECOES_NAV, '/estoque/painel')).toBe('estoque')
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

  it('com o almoxarifado os três papéis passam do limite e recolhem os grupos', () => {
    expect(deveRecolherGrupos(filtrarPorPapel(SECOES_NAV, 'ADMIN'))).toBe(true)
    expect(deveRecolherGrupos(filtrarPorPapel(SECOES_NAV, 'ALMOXARIFE'))).toBe(true)
    expect(deveRecolherGrupos(filtrarPorPapel(SECOES_NAV, 'ATENDENTE'))).toBe(true)
  })

  it('menu pequeno mantém os grupos abertos', () => {
    expect(deveRecolherGrupos([secaoCom(LIMITE_ITENS_SEM_RECOLHER)])).toBe(false)
  })

  it('soma os itens de todas as seções e recolhe só acima do limite', () => {
    expect(deveRecolherGrupos([secaoCom(3), secaoCom(3)])).toBe(false)
    expect(deveRecolherGrupos([secaoCom(4), secaoCom(3)])).toBe(true)
  })
})
