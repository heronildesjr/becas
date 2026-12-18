import { describe, expect, it } from 'vitest'
import type { Movimento } from '@becas/shared'
import {
  contagemDaOrigem,
  ehCondicaoMantida,
  legendaDaFoto,
  mudancasDoMovimento,
  textoAlternativoDaFoto,
  tituloDoMovimento,
} from './linha-do-tempo'

const ARARA = { id: '00000000-0000-4000-8000-0000000000a1', caminho: 'Sala do acervo > Arara A' }
const CAIXA = { id: '00000000-0000-4000-8000-0000000000a2', caminho: 'Sala do acervo > Caixa 1' }

function movimento(extra: Partial<Movimento> = {}): Movimento {
  return {
    id: '00000000-0000-4000-8000-000000000001',
    operacaoId: '00000000-0000-4000-8000-000000000002',
    tipo: 'TRANSFERENCIA_LOCAL',
    em: '2027-01-12T15:30:00.000Z',
    usuario: { id: '00000000-0000-4000-8000-000000000003', nome: 'Marina' },
    unidade: { id: '00000000-0000-4000-8000-000000000004', codigo: 'B0000018' },
    variante: { id: '00000000-0000-4000-8000-000000000005', rotulo: 'Beca M Preto' },
    qtd: 1,
    condicaoDe: 'USADA',
    condicaoPara: 'USADA',
    statusDe: 'DISPONIVEL',
    statusPara: 'DISPONIVEL',
    localDe: ARARA,
    localPara: CAIXA,
    motivo: null,
    motivoBaixa: null,
    origemRef: null,
    lote: null,
    fotos: [],
    ...extra,
  }
}

describe('mudancasDoMovimento', () => {
  it('transferência mostra só o local', () => {
    expect(mudancasDoMovimento(movimento())).toEqual([
      { campo: 'Local', de: 'Sala do acervo > Arara A', para: 'Sala do acervo > Caixa 1' },
    ])
  })

  it('saída para uso muda status e tira a peça do local', () => {
    const m = movimento({ tipo: 'SAIDA', statusPara: 'EM_USO', localPara: null })
    expect(mudancasDoMovimento(m)).toEqual([
      { campo: 'Status', de: 'Disponível', para: 'Em uso' },
      { campo: 'Local', de: 'Sala do acervo > Arara A', para: 'Fora do almoxarifado' },
    ])
  })

  it('retorno com a Nova virando Seminova mostra status e condição, sem repetir o local fora', () => {
    const m = movimento({
      tipo: 'RETORNO',
      statusDe: 'EM_USO',
      statusPara: 'HIGIENIZACAO',
      condicaoDe: 'NOVA',
      condicaoPara: 'SEMINOVA',
      localDe: null,
      localPara: null,
    })
    expect(mudancasDoMovimento(m).map((x) => x.campo)).toEqual(['Status', 'Condição'])
  })

  it('mudança de condição mostra só a condição', () => {
    const m = movimento({
      tipo: 'MUDANCA_CONDICAO',
      condicaoDe: 'USADA',
      condicaoPara: 'DESGASTADA',
      localPara: ARARA,
    })
    expect(mudancasDoMovimento(m)).toEqual([{ campo: 'Condição', de: 'Usada', para: 'Desgastada' }])
  })

  it('a entrada mostra com o que a peça entrou, sem "de"', () => {
    const m = movimento({
      tipo: 'ENTRADA_COMPRA',
      statusDe: null,
      condicaoDe: null,
      condicaoPara: 'NOVA',
      localDe: null,
      localPara: ARARA,
    })
    expect(mudancasDoMovimento(m)).toEqual([
      { campo: 'Status', de: null, para: 'Disponível' },
      { campo: 'Condição', de: null, para: 'Nova' },
      { campo: 'Local', de: null, para: 'Sala do acervo > Arara A' },
    ])
  })

  it('movimento que não muda nada visível devolve lista vazia', () => {
    const m = movimento({ localPara: ARARA })
    expect(mudancasDoMovimento(m)).toEqual([])
  })
})

describe('condição mantida', () => {
  const mantida = movimento({
    tipo: 'MUDANCA_CONDICAO',
    condicaoDe: 'USADA',
    condicaoPara: 'USADA',
    localPara: ARARA,
  })

  it('é a mudança de condição para a mesma condição, e ganha título próprio', () => {
    expect(ehCondicaoMantida(mantida)).toBe(true)
    expect(tituloDoMovimento(mantida)).toBe('Condição mantida')
    expect(mudancasDoMovimento(mantida)).toEqual([])
  })

  it('mudança que piora mantém o título do tipo', () => {
    const piora = { ...mantida, condicaoPara: 'DESGASTADA' as const }
    expect(ehCondicaoMantida(piora)).toBe(false)
    expect(tituloDoMovimento(piora)).toBe('Mudança de condição')
  })
})

describe('texto das fotos', () => {
  it('texto alternativo descreve o movimento, a peça e a data', () => {
    expect(textoAlternativoDaFoto(movimento({ tipo: 'MUDANCA_CONDICAO' }))).toBe(
      'Foto da mudança de condição de B0000018, 12/01/2027',
    )
  })

  it('sem unidade (movimento de saldo) fala de "uma peça"', () => {
    expect(textoAlternativoDaFoto(movimento({ tipo: 'BAIXA', unidade: null }))).toContain(
      'de uma peça',
    )
  })

  it('a legenda traz tipo, data e quem fez', () => {
    expect(legendaDaFoto(movimento({ tipo: 'ENVIO_MANUTENCAO' }))).toBe(
      'Envio para manutenção, 12/01/2027, por Marina',
    )
  })
})

describe('fotosDoLivro', () => {
  it('junta as fotos de todos os movimentos na ordem do livro', async () => {
    const { fotosDoLivro, indiceDaFoto } = await import('./linha-do-tempo')
    const f = (n: number) => ({
      id: `00000000-0000-4000-8000-0000000000f${n}`,
      url: `/api/arquivos/${n}/conteudo`,
    })
    const novo = movimento({ id: '00000000-0000-4000-8000-0000000000b1', fotos: [f(1), f(2)] })
    const velho = movimento({
      id: '00000000-0000-4000-8000-0000000000b2',
      tipo: 'ENVIO_MANUTENCAO',
      fotos: [f(3)],
    })
    const fotos = fotosDoLivro([novo, movimento({ fotos: [] }), velho])
    expect(fotos.map((x) => x.id.slice(-1))).toEqual(['1', '2', '3'])
    expect(fotos[2]?.legenda).toBe('Envio para manutenção, 12/01/2027, por Marina')
    expect(fotos[2]?.movimentoId).toBe(velho.id)
    expect(indiceDaFoto(fotos, f(3).id)).toBe(2)
    expect(indiceDaFoto(fotos, 'nada')).toBe(-1)
  })
})

describe('contagemDaOrigem', () => {
  it('lê o id da contagem no origemRef da aprovação', () => {
    expect(contagemDaOrigem('contagem:0190f3c2-8a4e-7b1a-9c3d-2f6e5a4b3c21')).toBe(
      '0190f3c2-8a4e-7b1a-9c3d-2f6e5a4b3c21',
    )
  })

  it('outra origem, vazio ou nulo dá nulo', () => {
    expect(contagemDaOrigem('pedido:1')).toBeNull()
    expect(contagemDaOrigem('contagem:')).toBeNull()
    expect(contagemDaOrigem(null)).toBeNull()
  })
})
