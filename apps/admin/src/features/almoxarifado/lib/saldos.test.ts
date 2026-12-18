import { describe, expect, it } from 'vitest'
import type { SaldoDetalhe } from '@becas/shared'
import {
  acoesDoBalde,
  alvoDoBalde,
  baldesDoDetalhe,
  chaveDoBalde,
  condicoesComPecas,
  ondeEstaOBalde,
} from './saldos'

const VARIANTE = {
  id: '00000000-0000-4000-8000-0000000000c1',
  cor: 'Preto',
  rotulo: 'Capelo tradicional · 58 · Preto',
  modelo: { id: '00000000-0000-4000-8000-0000000000c2', nome: 'Capelo tradicional' },
  tipoPeca: { id: '00000000-0000-4000-8000-0000000000c3', nome: 'Capelo' },
  tamanho: { id: '00000000-0000-4000-8000-0000000000c4', rotulo: '58' },
}
const LOCAL = { id: '00000000-0000-4000-8000-0000000000a1', caminho: 'Sala > Caixa 1' }

const DETALHE: SaldoDetalhe = {
  variante: VARIANTE,
  emEstoque: [
    { condicao: 'USADA', local: LOCAL, qtd: 40 },
    { condicao: 'NOVA', local: LOCAL, qtd: 5 },
  ],
  fora: [
    { condicao: 'USADA', status: 'EM_USO', qtd: 6 },
    { condicao: 'USADA', status: 'EXTRAVIADA', qtd: 1 },
  ],
}

describe('baldesDoDetalhe', () => {
  it('separa o que está no almoxarifado do que está fora e ignora status que saldo não tem', () => {
    const { dentro, fora } = baldesDoDetalhe(DETALHE)
    expect(dentro.map((b) => [b.condicao, b.status, b.qtd])).toEqual([
      ['USADA', 'DISPONIVEL', 40],
      ['NOVA', 'DISPONIVEL', 5],
    ])
    expect(fora.map((b) => [b.status, b.qtd])).toEqual([['EM_USO', 6]])
  })

  it('diz onde o balde está: o caminho do local ou o status', () => {
    const { dentro, fora } = baldesDoDetalhe(DETALHE)
    expect(ondeEstaOBalde(dentro[0]!)).toBe('Sala > Caixa 1')
    expect(ondeEstaOBalde(fora[0]!)).toBe('Em uso')
  })
})

describe('alvoDoBalde', () => {
  it('balde no almoxarifado leva o local de origem e o tamanho como máximo', () => {
    const { dentro } = baldesDoDetalhe(DETALHE)
    const alvo = alvoDoBalde(dentro[0]!)
    expect(alvo).toMatchObject({
      rastreio: 'QUANTIDADE',
      unidades: [],
      maxQtd: 40,
      estado: { condicao: 'USADA', status: 'DISPONIVEL', localId: LOCAL.id },
    })
    expect(alvo.saldos).toEqual([
      {
        varianteId: VARIANTE.id,
        condicao: 'USADA',
        statusDe: 'DISPONIVEL',
        localDeId: LOCAL.id,
        qtd: 1,
      },
    ])
  })

  it('balde fora do almoxarifado não leva local', () => {
    const { fora } = baldesDoDetalhe(DETALHE)
    expect(alvoDoBalde(fora[0]!).saldos[0]).toMatchObject({ statusDe: 'EM_USO', localDeId: null })
  })

  it('chave muda com a condição, o status e o local', () => {
    const { dentro, fora } = baldesDoDetalhe(DETALHE)
    const chaves = new Set([...dentro, ...fora].map(chaveDoBalde))
    expect(chaves.size).toBe(3)
  })
})

describe('acoesDoBalde', () => {
  const { dentro, fora } = baldesDoDetalhe(DETALHE)

  it('atendente não opera', () => {
    expect(acoesDoBalde(dentro[0]!, 'ATENDENTE')).toEqual([])
  })

  it('balde no almoxarifado: saída (só em uso), transferência, condição, envios e extravio', () => {
    const tipos = acoesDoBalde(dentro[0]!, 'ALMOXARIFE').map((a) => a.tipo)
    expect(tipos).toEqual(
      expect.arrayContaining([
        'SAIDA',
        'TRANSFERENCIA_LOCAL',
        'MUDANCA_CONDICAO',
        'ENVIO_HIGIENIZACAO',
        'ENVIO_MANUTENCAO',
      ]),
    )
    expect(tipos).not.toContain('BAIXA')
  })

  it('baixa só para o administrador', () => {
    expect(acoesDoBalde(dentro[0]!, 'ADMIN').map((a) => a.tipo)).toContain('BAIXA')
  })

  it('balde em uso aceita retorno', () => {
    expect(acoesDoBalde(fora[0]!, 'ALMOXARIFE').map((a) => a.tipo)).toContain('RETORNO')
  })
})

describe('condicoesComPecas', () => {
  it('só as condições com peça, na ordem dada', () => {
    expect(
      condicoesComPecas({ USADA: 3, NOVA: 2, SEMINOVA: 0 }, ['NOVA', 'SEMINOVA', 'USADA']),
    ).toEqual([
      { condicao: 'NOVA', qtd: 2 },
      { condicao: 'USADA', qtd: 3 },
    ])
  })
})
