import { describe, expect, it } from 'vitest'
import type { StatusUnidade } from '../almoxarifado/enums'
import type { Condicao } from '../catalogo/enums'
import {
  STATUS_DO_RECORTE,
  calcularMontaveis,
  fraseDoPatamar,
  type ItemDoKitCalculo,
  type LinhaEstoque,
  type MontaveisPorCor,
  type Recorte,
  type ResultadoRecorte,
} from './montaveis'

// Dataset fixo do §3.4 do plano da F3.

const BECA = 'tipo-beca'
const CAPELO = 'tipo-capelo'
const FAIXA = 'tipo-faixa'
const BORLA = 'tipo-borla'

const TAM = {
  P: { id: 'tam-p', rotulo: 'P', ordem: 1 },
  M: { id: 'tam-m', rotulo: 'M', ordem: 2 },
  G: { id: 'tam-g', rotulo: 'G', ordem: 3 },
  C56: { id: 'tam-56', rotulo: '56', ordem: 1 },
  C58: { id: 'tam-58', rotulo: '58', ordem: 2 },
  FAIXA_UNICO: { id: 'tam-faixa-unico', rotulo: 'Único', ordem: 1 },
  BORLA_UNICO: { id: 'tam-borla-unico', rotulo: 'Único', ordem: 1 },
} as const

const MODELO = {
  BECA_TRADICIONAL: 'mod-beca-tradicional',
  CAPELO_CLASSICO: 'mod-capelo-classico',
  CAPELO_LUXO: 'mod-capelo-luxo',
  FAIXA_CETIM: 'mod-faixa-cetim',
  BORLA_SEDA: 'mod-borla-seda',
} as const

const I1: ItemDoKitCalculo = {
  id: 'I1',
  ordem: 1,
  tipoPecaId: BECA,
  tipoNome: 'Beca',
  modeloId: null,
  modeloNome: null,
  qtd: 1,
  obrigatorio: true,
  regraCor: 'FIXA',
  corFixaChave: 'preto',
  condicaoMinima: 'USADA',
  tamanhos: [TAM.P, TAM.M, TAM.G],
}
const I2: ItemDoKitCalculo = {
  id: 'I2',
  ordem: 2,
  tipoPecaId: CAPELO,
  tipoNome: 'Capelo',
  modeloId: MODELO.CAPELO_CLASSICO,
  modeloNome: 'Capelo clássico',
  qtd: 1,
  obrigatorio: true,
  regraCor: 'FIXA',
  corFixaChave: null,
  condicaoMinima: 'SEMINOVA',
  tamanhos: [TAM.C56, TAM.C58],
}
const I3: ItemDoKitCalculo = {
  id: 'I3',
  ordem: 3,
  tipoPecaId: FAIXA,
  tipoNome: 'Faixa',
  modeloId: null,
  modeloNome: null,
  qtd: 2,
  obrigatorio: true,
  regraCor: 'POR_TURMA',
  corFixaChave: null,
  condicaoMinima: 'USADA',
  tamanhos: [TAM.FAIXA_UNICO],
}
const I4: ItemDoKitCalculo = {
  id: 'I4',
  ordem: 4,
  tipoPecaId: BORLA,
  tipoNome: 'Borla',
  modeloId: null,
  modeloNome: null,
  qtd: 1,
  obrigatorio: false,
  regraCor: 'POR_TURMA',
  corFixaChave: null,
  condicaoMinima: 'USADA',
  tamanhos: [TAM.BORLA_UNICO],
}

function chave(cor: string): string {
  return cor.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

function linha(
  tipoPecaId: string,
  modeloId: string,
  tamanhoId: string,
  cor: string,
  status: StatusUnidade,
  condicao: Condicao,
  qtd: number,
): LinhaEstoque {
  return {
    varianteId: `${modeloId}|${tamanhoId}|${chave(cor)}`,
    tipoPecaId,
    modeloId,
    tamanhoId,
    corChave: chave(cor),
    cor,
    condicao,
    status,
    qtd,
  }
}

const LINHAS: LinhaEstoque[] = [
  // Beca tradicional Preto P
  linha(BECA, MODELO.BECA_TRADICIONAL, TAM.P.id, 'Preto', 'DISPONIVEL', 'USADA', 3),
  linha(BECA, MODELO.BECA_TRADICIONAL, TAM.P.id, 'Preto', 'DISPONIVEL', 'DESGASTADA', 1),
  linha(BECA, MODELO.BECA_TRADICIONAL, TAM.P.id, 'Preto', 'EM_USO', 'SEMINOVA', 1),
  // Beca tradicional Preto M
  linha(BECA, MODELO.BECA_TRADICIONAL, TAM.M.id, 'Preto', 'DISPONIVEL', 'NOVA', 5),
  linha(BECA, MODELO.BECA_TRADICIONAL, TAM.M.id, 'Preto', 'HIGIENIZACAO', 'USADA', 2),
  linha(BECA, MODELO.BECA_TRADICIONAL, TAM.M.id, 'Preto', 'MANUTENCAO', 'NOVA', 1),
  // Beca tradicional Preto G
  linha(BECA, MODELO.BECA_TRADICIONAL, TAM.G.id, 'Preto', 'DISPONIVEL', 'SEMINOVA', 1),
  // Beca tradicional Azul M: fora (cor fixa Preto)
  linha(BECA, MODELO.BECA_TRADICIONAL, TAM.M.id, 'Azul', 'DISPONIVEL', 'NOVA', 4),
  // Capelo clássico Preto 56
  linha(CAPELO, MODELO.CAPELO_CLASSICO, TAM.C56.id, 'Preto', 'DISPONIVEL', 'SEMINOVA', 5),
  linha(CAPELO, MODELO.CAPELO_CLASSICO, TAM.C56.id, 'Preto', 'DISPONIVEL', 'USADA', 2),
  // Capelo clássico Preto 58
  linha(CAPELO, MODELO.CAPELO_CLASSICO, TAM.C58.id, 'Preto', 'DISPONIVEL', 'NOVA', 2),
  linha(CAPELO, MODELO.CAPELO_CLASSICO, TAM.C58.id, 'Preto', 'EM_USO', 'NOVA', 1),
  // Capelo clássico Branco 58: fixa sem cor aceita qualquer cor
  linha(CAPELO, MODELO.CAPELO_CLASSICO, TAM.C58.id, 'Branco', 'DISPONIVEL', 'NOVA', 1),
  // Capelo luxo Preto 58: outro modelo
  linha(CAPELO, MODELO.CAPELO_LUXO, TAM.C58.id, 'Preto', 'DISPONIVEL', 'NOVA', 5),
  // Faixa de cetim Azul royal: saldo e saldo fora
  linha(FAIXA, MODELO.FAIXA_CETIM, TAM.FAIXA_UNICO.id, 'Azul royal', 'DISPONIVEL', 'USADA', 9),
  linha(FAIXA, MODELO.FAIXA_CETIM, TAM.FAIXA_UNICO.id, 'Azul royal', 'DISPONIVEL', 'INSERVIVEL', 3),
  linha(FAIXA, MODELO.FAIXA_CETIM, TAM.FAIXA_UNICO.id, 'Azul royal', 'EM_USO', 'NOVA', 2),
  // Faixa de cetim Verde
  linha(FAIXA, MODELO.FAIXA_CETIM, TAM.FAIXA_UNICO.id, 'Verde', 'DISPONIVEL', 'NOVA', 4),
  // Borla de seda Azul royal
  linha(BORLA, MODELO.BORLA_SEDA, TAM.BORLA_UNICO.id, 'Azul royal', 'DISPONIVEL', 'NOVA', 1),
]

const resultado = calcularMontaveis([I4, I2, I3, I1], LINHAS)

function recorte(cor: string | null, nome: Recorte): ResultadoRecorte {
  const porCor = resultado.find((r) => r.cor === cor)
  if (!porCor) throw new Error(`cor ${String(cor)} ausente`)
  return porCor.recortes[nome]
}

function kitsPorItem(r: ResultadoRecorte): Record<string, number> {
  return Object.fromEntries(r.itens.map((item) => [item.itemId, item.kits]))
}

function aptasPorTamanho(r: ResultadoRecorte, itemId: string): Record<string, number> {
  const item = r.itens.find((i) => i.itemId === itemId)
  return Object.fromEntries((item?.porTamanho ?? []).map((t) => [t.rotulo, t.aptas]))
}

function tamanhosDe(r: ResultadoRecorte, itemId: string) {
  const bloco = r.porTamanho.find((p) => p.itemId === itemId)
  if (!bloco) throw new Error(`item ${itemId} sem por tamanho`)
  return Object.fromEntries(bloco.tamanhos.map((t) => [t.rotulo, t]))
}

describe('calcularMontaveis: dataset do §3.4', () => {
  it('os recortes contam os status da RN-03', () => {
    expect(STATUS_DO_RECORTE.AGORA).toEqual(['DISPONIVEL'])
    expect(STATUS_DO_RECORTE.ACERVO).toEqual(['DISPONIVEL', 'SEPARADA', 'EM_USO', 'HIGIENIZACAO'])
  })

  it('cores de turma: Azul royal e Verde, pelo total do acervo', () => {
    expect(resultado.map((r) => r.cor)).toEqual(['Azul royal', 'Verde'])
  })

  describe('recorte AGORA', () => {
    it('aptas por tamanho', () => {
      const azul = recorte('Azul royal', 'AGORA')
      expect(aptasPorTamanho(azul, 'I1')).toEqual({ P: 3, M: 5, G: 1 })
      expect(aptasPorTamanho(azul, 'I2')).toEqual({ '56': 5, '58': 3 })
      expect(aptasPorTamanho(azul, 'I3')).toEqual({ Único: 9 })
      expect(aptasPorTamanho(azul, 'I4')).toEqual({ Único: 1 })
      const verde = recorte('Verde', 'AGORA')
      expect(aptasPorTamanho(verde, 'I3')).toEqual({ Único: 4 })
      expect(aptasPorTamanho(verde, 'I4')).toEqual({ Único: 0 })
    })

    it('m(i) por cor', () => {
      expect(kitsPorItem(recorte('Azul royal', 'AGORA'))).toEqual({ I1: 9, I2: 8, I3: 4, I4: 1 })
      expect(kitsPorItem(recorte('Verde', 'AGORA'))).toEqual({ I1: 9, I2: 8, I3: 2, I4: 0 })
    })

    it('Azul royal: total 4, gargalo Faixa, sobra parada e próximo patamar', () => {
      const azul = recorte('Azul royal', 'AGORA')
      expect(azul.total).toBe(4)
      expect(azul.gargalos).toEqual([{ itemId: 'I3', rotulo: 'Faixa' }])
      const sobra = Object.fromEntries(azul.itens.map((i) => [i.itemId, i.sobra]))
      expect(sobra).toEqual({ I1: 5, I2: 4, I3: 1, I4: 0 })
      // Opcional: borla em min(1, 4) = 1 dos 4 kits.
      const borla = azul.itens.find((i) => i.itemId === 'I4')
      expect(borla?.obrigatorio).toBe(false)
      expect(Math.min(borla?.kits ?? 0, azul.total)).toBe(1)
      expect(azul.proximo).toEqual({
        liberam: 4,
        pecas: [
          {
            itemId: 'I3',
            rotulo: 'Faixa',
            tamanhoId: null,
            tamanho: null,
            cor: 'Azul royal',
            qtd: 8,
          },
        ],
      })
    })

    it('Verde: total 2, gargalo Faixa, faltam 12 faixas para +6 kits', () => {
      const verde = recorte('Verde', 'AGORA')
      expect(verde.total).toBe(2)
      expect(verde.gargalos.map((g) => g.itemId)).toEqual(['I3'])
      expect(verde.proximo?.liberam).toBe(6)
      expect(verde.proximo?.pecas.map((p) => p.qtd)).toEqual([12])
    })

    it('por tamanho, Beca (mínimo dos outros = 4)', () => {
      const beca = tamanhosDe(recorte('Azul royal', 'AGORA'), 'I1')
      expect(beca.P?.total).toBe(3)
      expect(beca.P?.gargalos).toEqual([{ itemId: 'I1', rotulo: 'Beca', tamanho: 'P' }])
      expect(beca.P?.proximo).toEqual({
        liberam: 1,
        pecas: [
          { itemId: 'I1', rotulo: 'Beca', tamanhoId: 'tam-p', tamanho: 'P', cor: null, qtd: 1 },
        ],
      })
      expect(beca.M?.total).toBe(4)
      expect(beca.M?.gargalos).toEqual([{ itemId: 'I3', rotulo: 'Faixa', tamanho: null }])
      expect(beca.G?.total).toBe(1)
      expect(beca.G?.gargalos).toEqual([{ itemId: 'I1', rotulo: 'Beca', tamanho: 'G' }])
      expect(beca.G?.proximo?.liberam).toBe(3)
      expect(beca.G?.proximo?.pecas.map((p) => [p.tamanho, p.qtd])).toEqual([['G', 3]])
    })

    it('por tamanho, Capelo (mínimo dos outros = 4)', () => {
      const capelo = tamanhosDe(recorte('Azul royal', 'AGORA'), 'I2')
      expect(capelo['56']?.total).toBe(4)
      expect(capelo['56']?.gargalos.map((g) => g.itemId)).toEqual(['I3'])
      expect(capelo['58']?.total).toBe(3)
      expect(capelo['58']?.gargalos).toEqual([
        { itemId: 'I2', rotulo: 'Capelo clássico', tamanho: '58' },
      ])
      expect(capelo['58']?.proximo?.liberam).toBe(1)
      expect(capelo['58']?.proximo?.pecas.map((p) => [p.tamanho, p.qtd])).toEqual([['58', 1]])
    })

    it('por tamanho só para obrigatórios com grade de mais de um tamanho', () => {
      expect(recorte('Azul royal', 'AGORA').porTamanho.map((p) => p.itemId)).toEqual(['I1', 'I2'])
    })
  })

  describe('recorte ACERVO', () => {
    it('aptas por tamanho', () => {
      const azul = recorte('Azul royal', 'ACERVO')
      expect(aptasPorTamanho(azul, 'I1')).toEqual({ P: 4, M: 7, G: 1 })
      expect(aptasPorTamanho(azul, 'I2')).toEqual({ '56': 5, '58': 4 })
      expect(aptasPorTamanho(azul, 'I3')).toEqual({ Único: 11 })
    })

    it('m(i) por cor', () => {
      expect(kitsPorItem(recorte('Azul royal', 'ACERVO'))).toEqual({
        I1: 12,
        I2: 9,
        I3: 5,
        I4: 1,
      })
      expect(kitsPorItem(recorte('Verde', 'ACERVO'))).toEqual({ I1: 12, I2: 9, I3: 2, I4: 0 })
    })

    it('totais: Azul royal 5 e Verde 2, gargalo Faixa', () => {
      expect(recorte('Azul royal', 'ACERVO').total).toBe(5)
      expect(recorte('Azul royal', 'ACERVO').gargalos.map((g) => g.itemId)).toEqual(['I3'])
      expect(recorte('Verde', 'ACERVO').total).toBe(2)
    })

    it('por tamanho, Beca (mínimo dos outros = 5)', () => {
      const beca = tamanhosDe(recorte('Azul royal', 'ACERVO'), 'I1')
      expect(beca.P?.total).toBe(4)
      expect(beca.P?.gargalos.map((g) => [g.itemId, g.tamanho])).toEqual([['I1', 'P']])
      expect(beca.M?.total).toBe(5)
      expect(beca.M?.gargalos.map((g) => [g.itemId, g.tamanho])).toEqual([['I3', null]])
      expect(beca.G?.total).toBe(1)
      expect(beca.G?.gargalos.map((g) => [g.itemId, g.tamanho])).toEqual([['I1', 'G']])
    })

    it('por tamanho, Capelo: empate no 56 na ordem do kit', () => {
      const capelo = tamanhosDe(recorte('Azul royal', 'ACERVO'), 'I2')
      expect(capelo['56']?.total).toBe(5)
      expect(capelo['56']?.gargalos).toEqual([
        { itemId: 'I2', rotulo: 'Capelo clássico', tamanho: '56' },
        { itemId: 'I3', rotulo: 'Faixa', tamanho: null },
      ])
      expect(capelo['58']?.total).toBe(4)
      expect(capelo['58']?.gargalos.map((g) => [g.itemId, g.tamanho])).toEqual([['I2', '58']])
    })

    it('os valores por tamanho não somam o total', () => {
      const beca = recorte('Azul royal', 'ACERVO').porTamanho[0]
      const soma = (beca?.tamanhos ?? []).reduce((s, t) => s + t.total, 0)
      expect(soma).toBe(10)
      expect(recorte('Azul royal', 'ACERVO').total).toBe(5)
    })
  })
})

describe('calcularMontaveis: casos extras', () => {
  const unico = { id: 'u', rotulo: 'Único', ordem: 1 }
  const item = (sobrescrever: Partial<ItemDoKitCalculo>): ItemDoKitCalculo => ({
    id: 'X',
    ordem: 1,
    tipoPecaId: 'tipo-x',
    tipoNome: 'Peça X',
    modeloId: null,
    modeloNome: null,
    qtd: 1,
    obrigatorio: true,
    regraCor: 'FIXA',
    corFixaChave: null,
    condicaoMinima: 'USADA',
    tamanhos: [unico],
    ...sobrescrever,
  })

  it('q = 2 com grade P e M: as duas peças de um kit são do mesmo tamanho', () => {
    const x = item({ qtd: 2, tamanhos: [TAM.P, TAM.M] })
    const linhas = [
      linha('tipo-x', 'm', TAM.P.id, 'Preto', 'DISPONIVEL', 'NOVA', 3),
      linha('tipo-x', 'm', TAM.M.id, 'Preto', 'DISPONIVEL', 'NOVA', 3),
    ]
    const [porCor] = calcularMontaveis([x], linhas)
    expect(porCor?.recortes.AGORA.itens[0]?.kits).toBe(2)
    expect(porCor?.recortes.AGORA.total).toBe(2)
  })

  it('kit sem item POR_TURMA: uma entrada com cor nula', () => {
    const r = calcularMontaveis(
      [item({})],
      [linha('tipo-x', 'm', 'u', 'Preto', 'DISPONIVEL', 'NOVA', 2)],
    )
    expect(r.map((c) => c.cor)).toEqual([null])
    expect(r[0]?.recortes.AGORA.total).toBe(2)
  })

  it('kit sem nenhuma peça: total 0 com todos os obrigatórios como gargalo', () => {
    const r: MontaveisPorCor[] = calcularMontaveis([I1, I2, I3, I4], [])
    expect(r).toHaveLength(1)
    expect(r[0]?.cor).toBeNull()
    for (const nome of ['AGORA', 'ACERVO'] as const) {
      const rec = r[0]?.recortes[nome]
      expect(rec?.total).toBe(0)
      expect(rec?.gargalos.map((g) => g.itemId)).toEqual(['I1', 'I2', 'I3'])
      expect(rec?.proximo?.liberam).toBe(1)
      expect(rec?.proximo?.pecas.map((p) => [p.itemId, p.qtd])).toEqual([
        ['I1', 1],
        ['I2', 1],
        ['I3', 2],
      ])
    }
  })

  it('um só obrigatório: próximo patamar é total + 1', () => {
    const x = item({ tamanhos: [TAM.P, TAM.M] })
    const linhas = [
      linha('tipo-x', 'm', TAM.P.id, 'Preto', 'DISPONIVEL', 'NOVA', 3),
      linha('tipo-x', 'm', TAM.M.id, 'Preto', 'DISPONIVEL', 'NOVA', 1),
    ]
    const rec = calcularMontaveis([x], linhas)[0]?.recortes.AGORA
    expect(rec?.total).toBe(4)
    expect(rec?.proximo).toEqual({
      liberam: 1,
      pecas: [{ itemId: 'X', rotulo: 'Peça X', tamanhoId: null, tamanho: null, cor: null, qtd: 1 }],
    })
    // Sem outros obrigatórios, o total por tamanho é o do próprio tamanho.
    const tamanhos = rec?.porTamanho[0]?.tamanhos ?? []
    expect(tamanhos.map((t) => [t.rotulo, t.total, t.proximo?.liberam])).toEqual([
      ['P', 3, 1],
      ['M', 1, 1],
    ])
  })

  it('cor fixa compara pela chave do texto', () => {
    const x = item({ corFixaChave: 'azul royal' })
    const linhas = [
      linha('tipo-x', 'm', 'u', 'Azul Royal', 'DISPONIVEL', 'NOVA', 2),
      linha('tipo-x', 'm', 'u', 'Verde', 'DISPONIVEL', 'NOVA', 5),
    ]
    expect(calcularMontaveis([x], linhas)[0]?.recortes.AGORA.total).toBe(2)
  })

  it('linhas com quantidade zero ou tamanho fora da grade não contam', () => {
    const linhas = [
      linha('tipo-x', 'm', 'u', 'Preto', 'DISPONIVEL', 'NOVA', 0),
      linha('tipo-x', 'm', 'outro', 'Preto', 'DISPONIVEL', 'NOVA', 7),
    ]
    expect(calcularMontaveis([item({})], linhas)[0]?.recortes.AGORA.total).toBe(0)
  })

  it('SEPARADA conta no acervo e não no agora', () => {
    const linhas = [linha('tipo-x', 'm', 'u', 'Preto', 'SEPARADA', 'NOVA', 2)]
    const rec = calcularMontaveis([item({})], linhas)[0]?.recortes
    expect(rec?.AGORA.total).toBe(0)
    expect(rec?.ACERVO.total).toBe(2)
  })

  it('cores empatadas no total saem em ordem alfabética', () => {
    const faixa = item({ regraCor: 'POR_TURMA' })
    const linhas = [
      linha('tipo-x', 'm', 'u', 'Vinho', 'DISPONIVEL', 'NOVA', 1),
      linha('tipo-x', 'm', 'u', 'Azul', 'DISPONIVEL', 'NOVA', 1),
      linha('tipo-x', 'm', 'u', 'Dourado', 'DISPONIVEL', 'NOVA', 3),
    ]
    expect(calcularMontaveis([faixa], linhas).map((c) => c.cor)).toEqual([
      'Dourado',
      'Azul',
      'Vinho',
    ])
  })
})

describe('fraseDoPatamar', () => {
  it('plural com cor', () => {
    expect(
      fraseDoPatamar({
        liberam: 4,
        pecas: [
          {
            itemId: 'I3',
            rotulo: 'Faixa',
            tamanhoId: null,
            tamanho: null,
            cor: 'Azul royal',
            qtd: 8,
          },
        ],
      }),
    ).toBe('Faltam 8 peças aptas de Faixa Azul royal para +4 kits.')
  })

  it('singular com tamanho', () => {
    expect(
      fraseDoPatamar({
        liberam: 1,
        pecas: [{ itemId: 'I1', rotulo: 'Beca', tamanhoId: 'p', tamanho: 'P', cor: null, qtd: 1 }],
      }),
    ).toBe('Falta 1 peça apta de Beca tam. P para +1 kit.')
  })

  it('mais de uma peça, unidas por "e"', () => {
    expect(
      fraseDoPatamar({
        liberam: 1,
        pecas: [
          {
            itemId: 'I2',
            rotulo: 'Capelo clássico',
            tamanhoId: '56',
            tamanho: '56',
            cor: null,
            qtd: 1,
          },
          { itemId: 'I3', rotulo: 'Faixa', tamanhoId: null, tamanho: null, cor: 'Verde', qtd: 2 },
          { itemId: 'I5', rotulo: 'Borla', tamanhoId: null, tamanho: null, cor: null, qtd: 1 },
        ],
      }),
    ).toBe(
      'Faltam peças aptas: 1 de Capelo clássico tam. 56, 2 de Faixa Verde e 1 de Borla, para +1 kit.',
    )
  })
})
