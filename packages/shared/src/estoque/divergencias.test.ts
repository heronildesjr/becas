import { describe, expect, it } from 'vitest'
import { STATUS_UNIDADE, type StatusUnidade } from '../almoxarifado/enums'
import {
  classificarItem,
  classificarNaoContado,
  itemAlterado,
  marcaDoItem,
  mensagemLocalInativo,
  montarAjuste,
  movimentoTocaItem,
  recusaDaLeitura,
  type ContextoClassificacao,
  type EstadoAtual,
  type ItemClassificado,
  type ItemParaClassificar,
  type MovimentoParaMarca,
} from './divergencias'

// Locais: A e B no escopo, C fora dele.
const A = 'local-a'
const B = 'local-b'
const C = 'local-c'
const ESCOPO = new Set([A, B])

function contexto(sobrescrever: Partial<ContextoClassificacao> = {}): ContextoClassificacao {
  return { alterado: false, locaisDoEscopo: ESCOPO, locaisInativos: new Set(), ...sobrescrever }
}

function unidade(sobrescrever: Partial<ItemParaClassificar> = {}): ItemParaClassificar {
  return {
    origem: 'ESPERADO',
    unidadeId: 'u1',
    varianteId: 'v1',
    condicao: 'USADA',
    localId: A,
    localContadoId: A,
    qtdSistema: 1,
    qtdContada: 1,
    ...sobrescrever,
  }
}

function balde(sobrescrever: Partial<ItemParaClassificar> = {}): ItemParaClassificar {
  return {
    origem: 'ESPERADO',
    unidadeId: null,
    varianteId: 'v2',
    condicao: 'NOVA',
    localId: A,
    localContadoId: A,
    qtdSistema: 5,
    qtdContada: 5,
    ...sobrescrever,
  }
}

function estadoUnidade(status: StatusUnidade, localId: string | null = A): EstadoAtual {
  return { rastreio: 'UNITARIO', status, localId }
}

const saldo = (qtd: number): EstadoAtual => ({ rastreio: 'QUANTIDADE', qtd })

describe('classificarItem: uma linha da tabela do §2.4 por caso', () => {
  it('1: alterado não gera ação e pede recontagem', () => {
    const r = classificarItem(unidade(), estadoUnidade('DISPONIVEL'), contexto({ alterado: true }))
    expect(r).toMatchObject({ situacao: 'ALTERADO', caso: 1, acao: null, divergencia: null })
    expect(r.texto).toBe('Mudou durante a contagem: recontar')
    const b = classificarItem(balde({ qtdContada: 9 }), saldo(5), contexto({ alterado: true }))
    expect(b).toMatchObject({ situacao: 'ALTERADO', caso: 1, acao: null })
  })

  it('2: unidade esperada lida no mesmo local confere', () => {
    expect(classificarItem(unidade(), estadoUnidade('DISPONIVEL'), contexto())).toMatchObject({
      situacao: 'OK',
      caso: 2,
      acao: null,
      divergencia: 0,
      qtdSistemaFinal: 1,
    })
  })

  it('3: unidade esperada lida em outro local vira transferência', () => {
    const r = classificarItem(
      unidade({ localContadoId: B }),
      estadoUnidade('SEPARADA', A),
      contexto(),
    )
    expect(r).toMatchObject({ situacao: 'LOCAL', caso: 3, divergencia: 0 })
    expect(r.acao).toEqual({ tipo: 'TRANSFERENCIA', unidadeId: 'u1', localParaId: B })
  })

  it('4: unidade esperada não lida que continua no escopo é falta', () => {
    const r = classificarItem(
      unidade({ qtdContada: 0, localContadoId: null }),
      estadoUnidade('DISPONIVEL', B),
      contexto(),
    )
    expect(r).toMatchObject({ situacao: 'FALTA', caso: 4, divergencia: -1, qtdSistemaFinal: 1 })
    expect(r.acao).toEqual({ tipo: 'FALTA_UNIDADE', unidadeId: 'u1' })
  })

  it('5: unidade extraviada lida é sobra no local contado', () => {
    const r = classificarItem(
      unidade({ origem: 'ENCONTRADO', qtdSistema: 0, localId: null, localContadoId: B }),
      estadoUnidade('EXTRAVIADA', null),
      contexto(),
    )
    expect(r).toMatchObject({ situacao: 'SOBRA', caso: 5, divergencia: 1, qtdSistemaFinal: 0 })
    expect(r.acao).toEqual({ tipo: 'SOBRA_UNIDADE', unidadeId: 'u1', localParaId: B })
  })

  it('6: unidade lida disponível com local fora do escopo vira transferência, nunca sobra', () => {
    const r = classificarItem(
      unidade({ origem: 'ENCONTRADO', qtdSistema: 0, localId: null, localContadoId: A }),
      estadoUnidade('DISPONIVEL', C),
      contexto(),
    )
    expect(r).toMatchObject({ situacao: 'LOCAL', caso: 6 })
    expect(r.acao).toEqual({ tipo: 'TRANSFERENCIA', unidadeId: 'u1', localParaId: A })
  })

  it.each(['EM_USO', 'HIGIENIZACAO', 'MANUTENCAO'] as const)(
    '7: unidade lida %s é pendência que não bloqueia',
    (status) => {
      const r = classificarItem(unidade(), estadoUnidade(status, null), contexto())
      expect(r).toMatchObject({ situacao: 'PENDENCIA', caso: 7, acao: null, bloqueio: null })
    },
  )

  it('7: o texto diz o status e o caminho', () => {
    const r = classificarItem(unidade(), estadoUnidade('EM_USO', null), contexto())
    expect(r.texto).toBe('Está como Em uso no sistema: registre o retorno pela Movimentação')
  })

  it('8, 9 e 10: recusados na leitura, não viram item', () => {
    const beca = { tipoPecaId: 'beca', tipoNome: 'Beca' }
    expect(recusaDaLeitura({ status: 'BAIXADA', ...beca }, null)).toEqual({
      caso: 8,
      status: 409,
      mensagem: 'Peça baixada: corrija com nova entrada de acervo',
    })
    expect(recusaDaLeitura(null, null)).toMatchObject({ caso: 9, status: 400 })
    expect(
      recusaDaLeitura({ status: 'DISPONIVEL', tipoPecaId: 'capelo', tipoNome: 'Capelo' }, 'beca'),
    ).toEqual({ caso: 10, status: 409, mensagem: 'Fora do escopo desta contagem: Capelo' })
    expect(recusaDaLeitura({ status: 'DISPONIVEL', ...beca }, 'beca')).toBeNull()
    expect(recusaDaLeitura({ status: 'EXTRAVIADA', ...beca }, null)).toBeNull()
  })

  it('11: balde contado igual ao atual confere', () => {
    expect(classificarItem(balde(), saldo(5), contexto())).toMatchObject({
      situacao: 'OK',
      caso: 11,
      acao: null,
      divergencia: 0,
      qtdSistemaFinal: 5,
    })
  })

  it('12: balde contado menor que o atual é falta de saldo', () => {
    const r = classificarItem(balde({ qtdContada: 2 }), saldo(5), contexto())
    expect(r).toMatchObject({ situacao: 'FALTA', caso: 12, divergencia: -3 })
    expect(r.acao).toEqual({
      tipo: 'FALTA_SALDO',
      varianteId: 'v2',
      condicao: 'NOVA',
      localId: A,
      qtd: 3,
    })
  })

  it('13: balde contado maior que o atual (inclui encontrado) é sobra de saldo', () => {
    const r = classificarItem(balde({ qtdContada: 8 }), saldo(5), contexto())
    expect(r).toMatchObject({ situacao: 'SOBRA', caso: 13, divergencia: 3 })
    expect(r.acao).toEqual({
      tipo: 'SOBRA_SALDO',
      varianteId: 'v2',
      condicao: 'NOVA',
      localId: A,
      qtd: 3,
    })
    const encontrado = classificarItem(
      balde({ origem: 'ENCONTRADO', qtdSistema: 0, qtdContada: 2 }),
      saldo(0),
      contexto(),
    )
    expect(encontrado).toMatchObject({ situacao: 'SOBRA', caso: 13, divergencia: 2 })
  })

  it('14: item ainda não contado não tem situação; mexido depois da marca é ALTERADO', () => {
    expect(classificarNaoContado(saldo(5), contexto())).toBeNull()
    expect(classificarNaoContado(estadoUnidade('DISPONIVEL'), contexto())).toBeNull()
    expect(classificarNaoContado(saldo(5), contexto({ alterado: true }))).toMatchObject({
      situacao: 'ALTERADO',
      caso: 1,
      acao: null,
      divergencia: null,
      qtdSistemaFinal: 5,
      texto: 'Mudou durante a contagem: recontar',
    })
    expect(
      classificarNaoContado(estadoUnidade('EM_USO', null), contexto({ alterado: true })),
    ).toMatchObject({ situacao: 'ALTERADO', qtdSistemaFinal: 0, acao: null })
  })

  it('15: sobra ou transferência para local inativo bloqueia', () => {
    const inativo = contexto({ locaisInativos: new Set([B]) })
    const transferencia = classificarItem(
      unidade({ localContadoId: B }),
      estadoUnidade('DISPONIVEL', A),
      inativo,
    )
    expect(transferencia).toMatchObject({
      situacao: 'PENDENCIA',
      caso: 15,
      acao: null,
      bloqueio: { localId: B },
    })
    const sobra = classificarItem(
      unidade({ localContadoId: B }),
      estadoUnidade('EXTRAVIADA', null),
      inativo,
    )
    expect(sobra).toMatchObject({ caso: 15, acao: null, bloqueio: { localId: B } })
    const sobraSaldo = classificarItem(
      balde({ localId: B, localContadoId: B, qtdContada: 9 }),
      saldo(5),
      inativo,
    )
    expect(sobraSaldo).toMatchObject({ caso: 15, acao: null, bloqueio: { localId: B } })
    expect(mensagemLocalInativo('Caixa 3')).toBe(
      'O local Caixa 3 está inativo: reative ou reconte em outro local',
    )
  })
})

describe('classificarItem: fora da tabela nunca gera ação', () => {
  it('esperada não lida que hoje está fora do escopo ou em outro status', () => {
    for (const status of STATUS_UNIDADE) {
      for (const localId of [C, null]) {
        if ((status === 'DISPONIVEL' || status === 'SEPARADA') && localId !== null) {
          const r = classificarItem(
            unidade({ qtdContada: 0 }),
            estadoUnidade(status, localId),
            contexto(),
          )
          expect(r.acao).toBeNull()
          expect(r.situacao).toBe('ALTERADO')
        }
      }
      if (status !== 'DISPONIVEL' && status !== 'SEPARADA') {
        const r = classificarItem(
          unidade({ qtdContada: 0 }),
          estadoUnidade(status, null),
          contexto(),
        )
        expect(r).toMatchObject({ situacao: 'ALTERADO', acao: null })
      }
    }
  })

  it('encontrada no escopo em outro local é pendência, sem ação', () => {
    const r = classificarItem(
      unidade({ origem: 'ENCONTRADO', qtdSistema: 0, localContadoId: B }),
      estadoUnidade('DISPONIVEL', A),
      contexto(),
    )
    expect(r).toMatchObject({ situacao: 'PENDENCIA', caso: null, acao: null })
  })

  it('estado atual de outro rastreio é alterado', () => {
    expect(classificarItem(unidade(), saldo(1), contexto())).toMatchObject({
      situacao: 'ALTERADO',
      acao: null,
    })
    expect(classificarItem(balde(), estadoUnidade('DISPONIVEL'), contexto())).toMatchObject({
      situacao: 'ALTERADO',
      acao: null,
    })
  })

  // Produto cartesiano das entradas: a ação só sai quando valem as pré-condições das linhas
  // 3, 4, 5, 6, 12 e 13, e sempre que elas valem.
  const ORIGENS = ['ESPERADO', 'ENCONTRADO'] as const
  const LOCAIS = [A, B, C, null] as const
  const BOOLEANOS = [false, true] as const
  const ESCOPOS = [ESCOPO, null] as const

  function emEstoque(status: StatusUnidade): boolean {
    return status === 'DISPONIVEL' || status === 'SEPARADA'
  }

  function acaoEsperadaUnidade(
    origem: (typeof ORIGENS)[number],
    contada: number,
    destino: string | null,
    status: StatusUnidade,
    localAtual: string | null,
    ctx: ContextoClassificacao,
  ): string | null {
    if (ctx.alterado) return null
    const noEscopo =
      localAtual !== null && (ctx.locaisDoEscopo === null || ctx.locaisDoEscopo.has(localAtual))
    if (contada === 0) {
      return origem === 'ESPERADO' && emEstoque(status) && noEscopo ? 'FALTA_UNIDADE' : null
    }
    if (destino === null || ctx.locaisInativos.has(destino)) return null
    if (status === 'EXTRAVIADA') return 'SOBRA_UNIDADE'
    if (emEstoque(status) && localAtual !== destino && (origem === 'ESPERADO' || !noEscopo)) {
      return 'TRANSFERENCIA'
    }
    return null
  }

  it('unidades: todas as combinações', () => {
    let combinacoes = 0
    let comAcao = 0
    for (const origem of ORIGENS)
      for (const contada of [0, 1])
        for (const destino of LOCAIS)
          for (const status of STATUS_UNIDADE)
            for (const localAtual of LOCAIS)
              for (const alterado of BOOLEANOS)
                for (const escopo of ESCOPOS)
                  for (const destinoInativo of BOOLEANOS) {
                    const ctx = contexto({
                      alterado,
                      locaisDoEscopo: escopo,
                      locaisInativos: new Set(destinoInativo && destino ? [destino] : []),
                    })
                    const r: ItemClassificado = classificarItem(
                      unidade({ origem, qtdContada: contada, localContadoId: destino }),
                      estadoUnidade(status, localAtual),
                      ctx,
                    )
                    const esperado = acaoEsperadaUnidade(
                      origem,
                      contada,
                      destino,
                      status,
                      localAtual,
                      ctx,
                    )
                    combinacoes += 1
                    expect(r.acao?.tipo ?? null).toBe(esperado)
                    if (r.acao) {
                      comAcao += 1
                      expect([3, 4, 5, 6]).toContain(r.caso)
                      expect(r.bloqueio).toBeNull()
                    }
                    if (r.caso === null) expect(r.acao).toBeNull()
                    if (alterado) expect(r.situacao).toBe('ALTERADO')
                  }
    expect(combinacoes).toBe(2 * 2 * 4 * 7 * 4 * 2 * 2 * 2)
    expect(comAcao).toBeGreaterThan(0)
  })

  it('baldes: todas as combinações', () => {
    for (const contada of [0, 3, 5, 7])
      for (const local of [A, null])
        for (const alterado of BOOLEANOS)
          for (const inativo of BOOLEANOS) {
            const ctx = contexto({
              alterado,
              locaisInativos: new Set(inativo && local ? [local] : []),
            })
            const r = classificarItem(
              balde({ qtdContada: contada, localId: local, localContadoId: local }),
              saldo(5),
              ctx,
            )
            let esperado: string | null = null
            if (!alterado && local !== null) {
              if (contada < 5) esperado = 'FALTA_SALDO'
              else if (contada > 5 && !inativo) esperado = 'SOBRA_SALDO'
            }
            expect(r.acao?.tipo ?? null).toBe(esperado)
            if (r.acao) expect([12, 13]).toContain(r.caso)
            if (r.caso === null) expect(r.acao).toBeNull()
          }
  })
})

describe('marca e item alterado (§2.3)', () => {
  it('a marca é o seq da contagem ou o da abertura', () => {
    expect(marcaDoItem({ seqContagem: 40 }, 10)).toBe(40)
    expect(marcaDoItem({ seqContagem: null }, 10)).toBe(10)
  })

  it('alterado só com seq maior que a marca', () => {
    expect(itemAlterado(40, [{ seq: 12 }, { seq: 40 }])).toBe(false)
    expect(itemAlterado(40, [{ seq: 41 }])).toBe(true)
    expect(itemAlterado(40, [])).toBe(false)
  })

  const movimento = (sobrescrever: Partial<MovimentoParaMarca>): MovimentoParaMarca => ({
    seq: 1,
    unidadeId: null,
    varianteId: 'v2',
    condicaoDe: null,
    condicaoPara: null,
    localDeId: null,
    localParaId: null,
    ...sobrescrever,
  })

  it('unidade: o movimento toca pelo id', () => {
    const alvo = { unidadeId: 'u1', varianteId: 'v1', condicao: 'USADA' as const, localId: A }
    expect(movimentoTocaItem(alvo, movimento({ unidadeId: 'u1', varianteId: 'v1' }))).toBe(true)
    expect(movimentoTocaItem(alvo, movimento({ unidadeId: 'u2', varianteId: 'v1' }))).toBe(false)
  })

  it('balde: pela variante e pela condição e local de um dos lados', () => {
    const alvo = { unidadeId: null, varianteId: 'v2', condicao: 'NOVA' as const, localId: A }
    expect(movimentoTocaItem(alvo, movimento({ condicaoDe: 'NOVA', localDeId: A }))).toBe(true)
    expect(movimentoTocaItem(alvo, movimento({ condicaoPara: 'NOVA', localParaId: A }))).toBe(true)
    expect(
      movimentoTocaItem(alvo, movimento({ condicaoDe: 'NOVA', localDeId: B, localParaId: A })),
    ).toBe(false)
    expect(movimentoTocaItem(alvo, movimento({ condicaoDe: 'USADA', localDeId: A }))).toBe(false)
    expect(
      movimentoTocaItem(alvo, movimento({ varianteId: 'v9', condicaoDe: 'NOVA', localDeId: A })),
    ).toBe(false)
  })
})

describe('montarAjuste', () => {
  it('junta faltas, sobras e transferências por destino', () => {
    const plano = montarAjuste([
      { acao: { tipo: 'FALTA_UNIDADE', unidadeId: 'u1' } },
      { acao: null },
      { acao: { tipo: 'SOBRA_UNIDADE', unidadeId: 'u2', localParaId: A } },
      { acao: { tipo: 'TRANSFERENCIA', unidadeId: 'u3', localParaId: B } },
      { acao: { tipo: 'TRANSFERENCIA', unidadeId: 'u4', localParaId: A } },
      { acao: { tipo: 'TRANSFERENCIA', unidadeId: 'u5', localParaId: B } },
      {
        acao: { tipo: 'FALTA_SALDO', varianteId: 'v2', condicao: 'SEMINOVA', localId: A, qtd: 2 },
      },
      { acao: { tipo: 'SOBRA_SALDO', varianteId: 'v2', condicao: 'NOVA', localId: A, qtd: 2 } },
    ])
    expect(plano.ajuste).toEqual({
      faltas: {
        unidades: ['u1'],
        saldos: [
          { varianteId: 'v2', condicao: 'SEMINOVA', statusDe: 'DISPONIVEL', localDeId: A, qtd: 2 },
        ],
      },
      sobras: {
        unidades: [{ unidadeId: 'u2', localParaId: A }],
        saldos: [{ varianteId: 'v2', condicao: 'NOVA', localParaId: A, qtd: 2 }],
      },
    })
    expect(plano.transferencias).toEqual([
      { localParaId: B, unidades: ['u3', 'u5'] },
      { localParaId: A, unidades: ['u4'] },
    ])
  })

  it('sem falta nem sobra, o ajuste é nulo', () => {
    expect(montarAjuste([{ acao: null }])).toEqual({ ajuste: null, transferencias: [] })
    const soTransferencia = montarAjuste([
      { acao: { tipo: 'TRANSFERENCIA', unidadeId: 'u1', localParaId: A } },
    ])
    expect(soTransferencia.ajuste).toBeNull()
    expect(soTransferencia.transferencias).toHaveLength(1)
  })
})
