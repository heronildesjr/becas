import { describe, expect, it } from 'vitest'
import { montarPassosDoAlmoxarifado } from './passos-almoxarifado'

describe('montarPassosDoAlmoxarifado', () => {
  it('sem nada cadastrado: dois passos pendentes, numerados depois do catálogo', () => {
    const passos = montarPassosDoAlmoxarifado({ locais: 0, lotes: 0 }, { operar: true })
    expect(passos.map((p) => [p.numero, p.feito, p.acao])).toEqual([
      [5, false, 'Cadastrar'],
      [6, false, 'Cadastrar'],
    ])
    expect(passos[0]?.contagem).toBe('0 locais')
  })

  it('com dados: feitos e com "Abrir"', () => {
    const passos = montarPassosDoAlmoxarifado({ locais: 1, lotes: 3 }, { operar: true })
    expect(passos.map((p) => [p.feito, p.acao, p.contagem])).toEqual([
      [true, 'Abrir', '1 local'],
      [true, 'Abrir', '3 lotes'],
    ])
  })

  it('quem só lê vê os locais e fica sem link para as entradas', () => {
    const passos = montarPassosDoAlmoxarifado({ locais: 2, lotes: 0 }, { operar: false })
    expect(passos[0]).toMatchObject({ acao: 'Ver', para: '/almoxarifado/locais' })
    expect(passos[1]?.para).toBeNull()
  })
})
