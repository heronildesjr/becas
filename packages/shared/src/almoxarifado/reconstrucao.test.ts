import { describe, expect, it } from 'vitest'
import type { Condicao } from '../catalogo/enums'
import { TIPOS_MOVIMENTO, type StatusUnidade, type TipoMovimento } from './enums'
import {
  chaveFora,
  chaveSaldo,
  reconstruirSaldos,
  reconstruirUnidade,
  type MovimentoDoLivro,
} from './reconstrucao'

const L1 = 'local-1'
const L2 = 'local-2'
const V = 'variante-1'

let contador = 0

interface Passo {
  tipo: TipoMovimento
  unidadeId?: string | null
  qtd?: number
  de?: [Condicao, StatusUnidade, string | null] | null
  para: [Condicao, StatusUnidade, string | null]
}

function mov(p: Passo): MovimentoDoLivro {
  contador += 1
  return {
    seq: contador,
    tipo: p.tipo,
    unidadeId: p.unidadeId === undefined ? 'u1' : p.unidadeId,
    varianteId: V,
    qtd: p.qtd ?? 1,
    condicaoDe: p.de?.[0] ?? null,
    statusDe: p.de?.[1] ?? null,
    localDeId: p.de?.[2] ?? null,
    condicaoPara: p.para[0],
    statusPara: p.para[1],
    localParaId: p.para[2],
  }
}

describe('reconstruirUnidade', () => {
  it('repassa uma cadeia válida com todos os tipos de movimento', () => {
    const cadeia = [
      mov({ tipo: 'ENTRADA_COMPRA', para: ['NOVA', 'DISPONIVEL', L1] }),
      mov({
        tipo: 'SAIDA',
        de: ['NOVA', 'DISPONIVEL', L1],
        para: ['NOVA', 'SEPARADA', L1],
      }),
      mov({
        tipo: 'TRANSFERENCIA_LOCAL',
        de: ['NOVA', 'SEPARADA', L1],
        para: ['NOVA', 'SEPARADA', L2],
      }),
      mov({
        tipo: 'RETORNO',
        de: ['NOVA', 'SEPARADA', L2],
        para: ['NOVA', 'DISPONIVEL', L1],
      }),
      mov({
        tipo: 'SAIDA',
        de: ['NOVA', 'DISPONIVEL', L1],
        para: ['NOVA', 'SEPARADA', L1],
      }),
      mov({ tipo: 'SAIDA', de: ['NOVA', 'SEPARADA', L1], para: ['NOVA', 'EM_USO', null] }),
      mov({
        tipo: 'RETORNO',
        de: ['NOVA', 'EM_USO', null],
        para: ['SEMINOVA', 'HIGIENIZACAO', null],
      }),
      mov({
        tipo: 'ENVIO_MANUTENCAO',
        de: ['SEMINOVA', 'HIGIENIZACAO', null],
        para: ['SEMINOVA', 'MANUTENCAO', null],
      }),
      mov({
        tipo: 'MUDANCA_CONDICAO',
        de: ['SEMINOVA', 'MANUTENCAO', null],
        para: ['USADA', 'MANUTENCAO', null],
      }),
      mov({
        tipo: 'RESTAURACAO',
        de: ['USADA', 'MANUTENCAO', null],
        para: ['SEMINOVA', 'MANUTENCAO', null],
      }),
      mov({
        tipo: 'RETORNO_MANUTENCAO',
        de: ['SEMINOVA', 'MANUTENCAO', null],
        para: ['SEMINOVA', 'DISPONIVEL', L1],
      }),
      mov({
        tipo: 'ENVIO_HIGIENIZACAO',
        de: ['SEMINOVA', 'DISPONIVEL', L1],
        para: ['SEMINOVA', 'HIGIENIZACAO', null],
      }),
      mov({
        tipo: 'RETORNO_HIGIENIZACAO',
        de: ['SEMINOVA', 'HIGIENIZACAO', null],
        para: ['SEMINOVA', 'DISPONIVEL', L2],
      }),
      mov({
        tipo: 'SAIDA',
        de: ['SEMINOVA', 'DISPONIVEL', L2],
        para: ['SEMINOVA', 'EM_USO', null],
      }),
      mov({
        tipo: 'EXTRAVIO',
        de: ['SEMINOVA', 'EM_USO', null],
        para: ['SEMINOVA', 'EXTRAVIADA', null],
      }),
      mov({
        tipo: 'AJUSTE_INVENTARIO',
        de: ['SEMINOVA', 'EXTRAVIADA', null],
        para: ['SEMINOVA', 'DISPONIVEL', L1],
      }),
      mov({
        tipo: 'BAIXA',
        de: ['SEMINOVA', 'DISPONIVEL', L1],
        para: ['SEMINOVA', 'BAIXADA', null],
      }),
    ]
    const r = reconstruirUnidade(cadeia)
    expect(r).toEqual({
      condicao: 'SEMINOVA',
      status: 'BAIXADA',
      localId: null,
      usos: 1,
      usosNaUltimaAvaliacao: 1,
      problemas: [],
    })
    const tipos = new Set(cadeia.map((m) => m.tipo))
    expect(tipos.size).toBe(TIPOS_MOVIMENTO.length - 1)
  })

  it('a entrada de acervo, o décimo quarto tipo, também abre uma cadeia', () => {
    const r = reconstruirUnidade([
      mov({ tipo: 'ENTRADA_LEGADO', para: ['DESGASTADA', 'DISPONIVEL', L1] }),
    ])
    expect(r).toMatchObject({ condicao: 'DESGASTADA', status: 'DISPONIVEL', localId: L1, usos: 0 })
    expect(r.problemas).toEqual([])
  })

  it('conta usos só no retorno a partir de EM_USO e grava a avaliação na mudança e na restauração', () => {
    const r = reconstruirUnidade([
      mov({ tipo: 'ENTRADA_LEGADO', para: ['USADA', 'DISPONIVEL', L1] }),
      mov({ tipo: 'SAIDA', de: ['USADA', 'DISPONIVEL', L1], para: ['USADA', 'EM_USO', null] }),
      mov({
        tipo: 'RETORNO',
        de: ['USADA', 'EM_USO', null],
        para: ['USADA', 'DISPONIVEL', L1],
      }),
      mov({ tipo: 'SAIDA', de: ['USADA', 'DISPONIVEL', L1], para: ['USADA', 'EM_USO', null] }),
      mov({
        tipo: 'RETORNO',
        de: ['USADA', 'EM_USO', null],
        para: ['USADA', 'HIGIENIZACAO', null],
      }),
    ])
    expect(r).toMatchObject({ usos: 2, usosNaUltimaAvaliacao: 0, status: 'HIGIENIZACAO' })
    const avaliada = reconstruirUnidade([
      mov({ tipo: 'ENTRADA_LEGADO', para: ['USADA', 'DISPONIVEL', L1] }),
      mov({ tipo: 'SAIDA', de: ['USADA', 'DISPONIVEL', L1], para: ['USADA', 'EM_USO', null] }),
      mov({
        tipo: 'RETORNO',
        de: ['USADA', 'EM_USO', null],
        para: ['USADA', 'DISPONIVEL', L1],
      }),
      mov({
        tipo: 'MUDANCA_CONDICAO',
        de: ['USADA', 'DISPONIVEL', L1],
        para: ['USADA', 'DISPONIVEL', L1],
      }),
    ])
    expect(avaliada).toMatchObject({ usos: 1, usosNaUltimaAvaliacao: 1 })
  })

  it('retorno a partir de SEPARADA não conta uso', () => {
    const r = reconstruirUnidade([
      mov({ tipo: 'ENTRADA_COMPRA', para: ['NOVA', 'DISPONIVEL', L1] }),
      mov({ tipo: 'SAIDA', de: ['NOVA', 'DISPONIVEL', L1], para: ['NOVA', 'SEPARADA', L1] }),
      mov({ tipo: 'RETORNO', de: ['NOVA', 'SEPARADA', L1], para: ['NOVA', 'DISPONIVEL', L1] }),
    ])
    expect(r).toMatchObject({ usos: 0, condicao: 'NOVA' })
    expect(r.problemas).toEqual([])
  })

  it('ordena por seq antes de repassar', () => {
    const entrada = mov({ tipo: 'ENTRADA_COMPRA', para: ['NOVA', 'DISPONIVEL', L1] })
    const saida = mov({
      tipo: 'SAIDA',
      de: ['NOVA', 'DISPONIVEL', L1],
      para: ['NOVA', 'EM_USO', null],
    })
    const r = reconstruirUnidade([saida, entrada])
    expect(r.problemas).toEqual([])
    expect(r.status).toBe('EM_USO')
  })

  it('acusa origem que não bate com o estado anterior', () => {
    const r = reconstruirUnidade([
      mov({ tipo: 'ENTRADA_COMPRA', para: ['NOVA', 'DISPONIVEL', L1] }),
      mov({ tipo: 'SAIDA', de: ['USADA', 'DISPONIVEL', L1], para: ['USADA', 'EM_USO', null] }),
      mov({ tipo: 'RETORNO', de: ['USADA', 'SEPARADA', null], para: ['USADA', 'DISPONIVEL', L2] }),
      mov({
        tipo: 'TRANSFERENCIA_LOCAL',
        de: ['USADA', 'DISPONIVEL', L1],
        para: ['USADA', 'DISPONIVEL', L2],
      }),
    ])
    expect(r.problemas).toHaveLength(3)
    expect(r.problemas.join('\n')).toContain('condição de origem USADA difere de NOVA')
    expect(r.problemas.join('\n')).toContain('status de origem SEPARADA difere de EM_USO')
    expect(r.problemas.join('\n')).toContain('local de origem difere do local anterior')
  })

  it('acusa primeiro movimento que não é entrada, entrada repetida e quantidade errada', () => {
    const semEntrada = reconstruirUnidade([
      mov({ tipo: 'SAIDA', de: ['NOVA', 'DISPONIVEL', L1], para: ['NOVA', 'EM_USO', null] }),
    ])
    expect(semEntrada.problemas[0]).toContain('o primeiro movimento não é uma entrada')
    const repetida = reconstruirUnidade([
      mov({ tipo: 'ENTRADA_COMPRA', para: ['NOVA', 'DISPONIVEL', L1] }),
      mov({ tipo: 'ENTRADA_COMPRA', para: ['NOVA', 'DISPONIVEL', L1] }),
    ])
    expect(repetida.problemas.join('\n')).toContain('entrada de uma unidade que já existe')
    const dupla = reconstruirUnidade([
      mov({ tipo: 'ENTRADA_COMPRA', qtd: 2, para: ['NOVA', 'DISPONIVEL', L1] }),
    ])
    expect(dupla.problemas[0]).toContain('quantidade 2')
  })

  it('unidade sem movimentos é problema', () => {
    expect(reconstruirUnidade([]).problemas).toEqual(['Unidade sem movimentos'])
  })
})

function q(p: Omit<Passo, 'unidadeId'>): MovimentoDoLivro {
  return mov({ ...p, unidadeId: null })
}

describe('reconstruirSaldos', () => {
  it('soma entrada, saída, retorno com NOVA virando SEMINOVA, transferência, mudança, extravio e baixa', () => {
    const r = reconstruirSaldos([
      q({ tipo: 'ENTRADA_COMPRA', qtd: 10, para: ['NOVA', 'DISPONIVEL', L1] }),
      q({
        tipo: 'SAIDA',
        qtd: 6,
        de: ['NOVA', 'DISPONIVEL', L1],
        para: ['NOVA', 'EM_USO', null],
      }),
      q({
        tipo: 'RETORNO',
        qtd: 4,
        de: ['NOVA', 'EM_USO', null],
        para: ['SEMINOVA', 'DISPONIVEL', L1],
      }),
      q({
        tipo: 'TRANSFERENCIA_LOCAL',
        qtd: 3,
        de: ['SEMINOVA', 'DISPONIVEL', L1],
        para: ['SEMINOVA', 'DISPONIVEL', L2],
      }),
      q({
        tipo: 'MUDANCA_CONDICAO',
        qtd: 2,
        de: ['SEMINOVA', 'DISPONIVEL', L2],
        para: ['USADA', 'DISPONIVEL', L2],
      }),
      q({
        tipo: 'EXTRAVIO',
        qtd: 1,
        de: ['NOVA', 'EM_USO', null],
        para: ['NOVA', 'EXTRAVIADA', null],
      }),
      q({
        tipo: 'BAIXA',
        qtd: 1,
        de: ['USADA', 'DISPONIVEL', L2],
        para: ['USADA', 'BAIXADA', null],
      }),
    ])
    expect(r.problemas).toEqual([])
    expect([...r.saldos.entries()].sort()).toEqual(
      [
        [chaveSaldo(V, 'NOVA', L1), 4],
        [chaveSaldo(V, 'SEMINOVA', L1), 1],
        [chaveSaldo(V, 'SEMINOVA', L2), 1],
        [chaveSaldo(V, 'USADA', L2), 1],
      ].sort(),
    )
    expect([...r.fora.entries()]).toEqual([[chaveFora(V, 'NOVA', 'EM_USO'), 1]])
  })

  it('projeta higienização e manutenção em fora e tira zeros do resultado', () => {
    const r = reconstruirSaldos([
      q({ tipo: 'ENTRADA_COMPRA', qtd: 5, para: ['USADA', 'DISPONIVEL', L1] }),
      q({
        tipo: 'ENVIO_HIGIENIZACAO',
        qtd: 5,
        de: ['USADA', 'DISPONIVEL', L1],
        para: ['USADA', 'HIGIENIZACAO', null],
      }),
      q({
        tipo: 'ENVIO_MANUTENCAO',
        qtd: 2,
        de: ['USADA', 'HIGIENIZACAO', null],
        para: ['USADA', 'MANUTENCAO', null],
      }),
    ])
    expect(r.saldos.size).toBe(0)
    expect(r.fora.get(chaveFora(V, 'USADA', 'HIGIENIZACAO'))).toBe(3)
    expect(r.fora.get(chaveFora(V, 'USADA', 'MANUTENCAO'))).toBe(2)
  })

  it('sobra de inventário nasce sem origem', () => {
    const r = reconstruirSaldos([
      q({ tipo: 'AJUSTE_INVENTARIO', qtd: 3, para: ['USADA', 'DISPONIVEL', L1] }),
      q({
        tipo: 'AJUSTE_INVENTARIO',
        qtd: 1,
        de: ['USADA', 'DISPONIVEL', L1],
        para: ['USADA', 'EXTRAVIADA', null],
      }),
    ])
    expect(r.saldos.get(chaveSaldo(V, 'USADA', L1))).toBe(2)
    expect(r.problemas).toEqual([])
  })

  it('ignora movimentos de unidade', () => {
    const r = reconstruirSaldos([
      mov({ tipo: 'ENTRADA_COMPRA', unidadeId: 'u1', para: ['NOVA', 'DISPONIVEL', L1] }),
    ])
    expect(r.saldos.size).toBe(0)
    expect(r.fora.size).toBe(0)
  })

  it('acusa balde que ficou negativo no meio da história, mesmo que volte a positivo', () => {
    const r = reconstruirSaldos([
      q({ tipo: 'ENTRADA_COMPRA', qtd: 2, para: ['NOVA', 'DISPONIVEL', L1] }),
      q({
        tipo: 'SAIDA',
        qtd: 5,
        de: ['NOVA', 'DISPONIVEL', L1],
        para: ['NOVA', 'EM_USO', null],
      }),
      q({ tipo: 'ENTRADA_COMPRA', qtd: 10, para: ['NOVA', 'DISPONIVEL', L1] }),
    ])
    expect(r.problemas).toHaveLength(1)
    expect(r.problemas[0]).toContain('ficou negativo (-3)')
    expect(r.saldos.get(chaveSaldo(V, 'NOVA', L1))).toBe(7)
  })

  it('usa a ordem de seq, não a ordem do vetor', () => {
    const entrada = q({ tipo: 'ENTRADA_COMPRA', qtd: 2, para: ['NOVA', 'DISPONIVEL', L1] })
    const saida = q({
      tipo: 'SAIDA',
      qtd: 2,
      de: ['NOVA', 'DISPONIVEL', L1],
      para: ['NOVA', 'EM_USO', null],
    })
    expect(reconstruirSaldos([saida, entrada]).problemas).toEqual([])
  })
})
