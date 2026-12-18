import { describe, expect, it } from 'vitest'
import type { Condicao, Local, StatusUnidade } from '@becas/shared'
import {
  aceitaFotos,
  destinosDeRetorno,
  destinosDeSaida,
  exigeLocal,
  exigeMotivo,
  locaisParaTransferir,
  montarBaixa,
  montarMovimento,
  motivosDeBaixa,
  opcoesDeCondicao,
  schemaDoMovimento,
  valoresIniciaisDoMovimento,
  type AlvoMovimento,
  type MovimentoFormInput,
  type TipoDeAcao,
} from './formulario-movimento'

const LOCAL_A = '00000000-0000-4000-8000-0000000000a1'
const LOCAL_B = '00000000-0000-4000-8000-0000000000a2'
const UNIDADE = '00000000-0000-4000-8000-0000000000b1'
const FOTO = '00000000-0000-4000-8000-0000000000f1'

function alvo(
  condicao: Condicao,
  status: StatusUnidade,
  extra: Partial<AlvoMovimento> = {},
): AlvoMovimento {
  return {
    rotulo: 'B0000018',
    rastreio: 'UNITARIO',
    unidades: [UNIDADE],
    saldos: [],
    estado: { condicao, status, localId: status === 'DISPONIVEL' ? LOCAL_A : null },
    reavaliacaoPendente: false,
    ...extra,
  }
}

function dados(extra: Partial<MovimentoFormInput> = {}): MovimentoFormInput {
  return { destino: '', localParaId: '', condicaoPara: '', motivo: '', motivoBaixa: '', ...extra }
}

function erros(tipo: TipoDeAcao, a: AlvoMovimento, d: MovimentoFormInput) {
  const r = schemaDoMovimento(tipo, a).safeParse(d)
  return r.success
    ? []
    : r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
}

describe('destinos de saída e retorno', () => {
  it('disponível sai para separada ou em uso; separada só para em uso', () => {
    expect(destinosDeSaida('DISPONIVEL', 'UNITARIO')).toEqual(['SEPARADA', 'EM_USO'])
    expect(destinosDeSaida('SEPARADA', 'UNITARIO')).toEqual(['EM_USO'])
    expect(destinosDeSaida('EM_USO', 'UNITARIO')).toEqual([])
  })

  it('por quantidade não existe separada', () => {
    expect(destinosDeSaida('DISPONIVEL', 'QUANTIDADE')).toEqual(['EM_USO'])
  })

  it('em uso retorna para higienização ou direto ao local; separada só volta ao local', () => {
    expect(destinosDeRetorno('EM_USO', 'UNITARIO')).toEqual(['HIGIENIZACAO', 'DISPONIVEL'])
    expect(destinosDeRetorno('SEPARADA', 'UNITARIO')).toEqual(['DISPONIVEL'])
    expect(destinosDeRetorno('DISPONIVEL', 'UNITARIO')).toEqual([])
  })
})

describe('condições oferecidas', () => {
  it('mudança nunca oferece condição melhor e tira a atual, exceto na fila de reavaliação', () => {
    expect(opcoesDeCondicao('MUDANCA_CONDICAO', alvo('USADA', 'DISPONIVEL'))).toEqual([
      'DESGASTADA',
      'INSERVIVEL',
    ])
    expect(
      opcoesDeCondicao(
        'MUDANCA_CONDICAO',
        alvo('USADA', 'DISPONIVEL', { reavaliacaoPendente: true }),
      ),
    ).toEqual(['USADA', 'DESGASTADA', 'INSERVIVEL'])
  })

  it('peça por quantidade não tem "condição mantida"', () => {
    expect(
      opcoesDeCondicao(
        'MUDANCA_CONDICAO',
        alvo('USADA', 'DISPONIVEL', { rastreio: 'QUANTIDADE', reavaliacaoPendente: true }),
      ),
    ).toEqual(['DESGASTADA', 'INSERVIVEL'])
  })

  it('a inservível não tem para onde piorar', () => {
    expect(opcoesDeCondicao('MUDANCA_CONDICAO', alvo('INSERVIVEL', 'DISPONIVEL'))).toEqual([])
  })

  it('restauração oferece só condições melhores e nunca Nova', () => {
    expect(opcoesDeCondicao('RESTAURACAO', alvo('INSERVIVEL', 'MANUTENCAO'))).toEqual([
      'SEMINOVA',
      'USADA',
      'DESGASTADA',
    ])
    expect(opcoesDeCondicao('RESTAURACAO', alvo('SEMINOVA', 'DISPONIVEL'))).toEqual([])
  })
})

describe('o que cada tipo exige', () => {
  it('motivo obrigatório: manutenção, restauração, extravio e mudança que muda a condição', () => {
    expect(exigeMotivo('ENVIO_MANUTENCAO')).toBe(true)
    expect(exigeMotivo('RESTAURACAO')).toBe(true)
    expect(exigeMotivo('EXTRAVIO')).toBe(true)
    expect(exigeMotivo('TRANSFERENCIA_LOCAL')).toBe(false)
    expect(exigeMotivo('SAIDA')).toBe(false)
    expect(
      exigeMotivo('MUDANCA_CONDICAO', { condicaoPara: 'DESGASTADA', condicaoAtual: 'USADA' }),
    ).toBe(true)
    expect(exigeMotivo('MUDANCA_CONDICAO', { condicaoPara: 'USADA', condicaoAtual: 'USADA' })).toBe(
      false,
    )
  })

  it('local obrigatório: transferência, voltas e retorno direto ao local', () => {
    expect(exigeLocal('TRANSFERENCIA_LOCAL')).toBe(true)
    expect(exigeLocal('RETORNO_HIGIENIZACAO')).toBe(true)
    expect(exigeLocal('RETORNO_MANUTENCAO')).toBe(true)
    expect(exigeLocal('RETORNO', 'DISPONIVEL')).toBe(true)
    expect(exigeLocal('RETORNO', 'HIGIENIZACAO')).toBe(false)
    expect(exigeLocal('SAIDA', 'EM_USO')).toBe(false)
  })

  it('só mudança de condição, restauração, manutenção e baixa levam fotos', () => {
    expect(aceitaFotos('MUDANCA_CONDICAO')).toBe(true)
    expect(aceitaFotos('RESTAURACAO')).toBe(true)
    expect(aceitaFotos('ENVIO_MANUTENCAO')).toBe(true)
    expect(aceitaFotos('BAIXA')).toBe(true)
    expect(aceitaFotos('TRANSFERENCIA_LOCAL')).toBe(false)
    expect(aceitaFotos('EXTRAVIO')).toBe(false)
  })

  it('baixa: peça extraviada só por extravio; as demais, todos menos extravio', () => {
    expect(motivosDeBaixa('EXTRAVIADA')).toEqual(['EXTRAVIO'])
    expect(motivosDeBaixa('DISPONIVEL')).toEqual(['DESGASTE', 'AVARIA', 'VENDA', 'DOACAO'])
  })

  it('a transferência não oferece o local atual nem local inativo', () => {
    const local = (id: string, ativoEfetivo: boolean): Local => ({
      id,
      paiId: null,
      nome: id,
      tipo: 'OUTRO',
      ativo: ativoEfetivo,
      ativoEfetivo,
      caminho: [id],
      nivel: 1,
      unidades: 0,
      pecas: 0,
      criadoEm: '2026-12-01T10:00:00.000Z',
    })
    const lista = [local(LOCAL_A, true), local(LOCAL_B, true), local('c', false)]
    expect(locaisParaTransferir(lista, LOCAL_A).map((l) => l.id)).toEqual([LOCAL_B])
  })
})

describe('valores iniciais', () => {
  it('saída e retorno já vêm com o primeiro destino possível', () => {
    expect(valoresIniciaisDoMovimento('SAIDA', alvo('USADA', 'DISPONIVEL')).destino).toBe(
      'SEPARADA',
    )
    expect(valoresIniciaisDoMovimento('RETORNO', alvo('USADA', 'EM_USO')).destino).toBe(
      'HIGIENIZACAO',
    )
  })

  it('com uma única condição possível, ela já vem escolhida; com várias, o usuário escolhe', () => {
    expect(
      valoresIniciaisDoMovimento('MUDANCA_CONDICAO', alvo('DESGASTADA', 'DISPONIVEL')).condicaoPara,
    ).toBe('INSERVIVEL')
    expect(
      valoresIniciaisDoMovimento('MUDANCA_CONDICAO', alvo('USADA', 'DISPONIVEL')).condicaoPara,
    ).toBe('')
  })

  it('baixa começa no primeiro motivo permitido', () => {
    expect(valoresIniciaisDoMovimento('BAIXA', alvo('USADA', 'DISPONIVEL')).motivoBaixa).toBe(
      'DESGASTE',
    )
    expect(valoresIniciaisDoMovimento('BAIXA', alvo('USADA', 'EXTRAVIADA')).motivoBaixa).toBe(
      'EXTRAVIO',
    )
  })
})

describe('validação no formulário', () => {
  it('transferência pede o local e recusa o local atual', () => {
    const a = alvo('USADA', 'DISPONIVEL')
    expect(erros('TRANSFERENCIA_LOCAL', a, dados())).toEqual([
      { path: 'localParaId', message: 'Escolha o local' },
    ])
    expect(erros('TRANSFERENCIA_LOCAL', a, dados({ localParaId: LOCAL_A }))[0]?.message).toContain(
      'já está neste local',
    )
    expect(erros('TRANSFERENCIA_LOCAL', a, dados({ localParaId: LOCAL_B }))).toEqual([])
  })

  it('mudança de condição: motivo obrigatório só quando a condição muda', () => {
    const a = alvo('USADA', 'DISPONIVEL', { reavaliacaoPendente: true })
    expect(erros('MUDANCA_CONDICAO', a, dados({ condicaoPara: 'DESGASTADA' }))).toEqual([
      { path: 'motivo', message: 'Informe o motivo (pelo menos 3 caracteres)' },
    ])
    expect(erros('MUDANCA_CONDICAO', a, dados({ condicaoPara: 'USADA' }))).toEqual([])
    expect(
      erros('MUDANCA_CONDICAO', a, dados({ condicaoPara: 'DESGASTADA', motivo: 'Barra solta' })),
    ).toEqual([])
  })

  it('mudança recusa condição melhor ou desconhecida', () => {
    const a = alvo('USADA', 'DISPONIVEL')
    expect(
      erros('MUDANCA_CONDICAO', a, dados({ condicaoPara: 'NOVA', motivo: 'xxx' }))[0]?.path,
    ).toBe('condicaoPara')
    expect(erros('MUDANCA_CONDICAO', a, dados({ condicaoPara: '' }))[0]?.path).toBe('condicaoPara')
  })

  it('retorno direto ao local pede o local; para higienização não', () => {
    const a = alvo('USADA', 'EM_USO')
    expect(erros('RETORNO', a, dados({ destino: 'DISPONIVEL' }))[0]?.path).toBe('localParaId')
    expect(erros('RETORNO', a, dados({ destino: 'HIGIENIZACAO' }))).toEqual([])
    expect(erros('RETORNO', a, dados({ destino: 'SEPARADA' }))[0]?.path).toBe('destino')
  })

  it('motivo opcional preenchido curto demais é recusado', () => {
    expect(
      erros('SAIDA', alvo('USADA', 'DISPONIVEL'), dados({ destino: 'EM_USO', motivo: 'ab' }))[0]
        ?.path,
    ).toBe('motivo')
  })

  it('extravio e manutenção exigem motivo', () => {
    expect(erros('EXTRAVIO', alvo('USADA', 'EM_USO'), dados())[0]?.path).toBe('motivo')
    expect(erros('ENVIO_MANUTENCAO', alvo('USADA', 'DISPONIVEL'), dados())[0]?.path).toBe('motivo')
  })

  it('baixa recusa motivo que a peça não aceita', () => {
    expect(
      erros('BAIXA', alvo('USADA', 'DISPONIVEL'), dados({ motivoBaixa: 'EXTRAVIO' }))[0]?.path,
    ).toBe('motivoBaixa')
    expect(erros('BAIXA', alvo('USADA', 'DISPONIVEL'), dados({ motivoBaixa: 'DESGASTE' }))).toEqual(
      [],
    )
  })
})

describe('corpo enviado', () => {
  const alvos = { unidades: [UNIDADE], saldos: [] }

  it('transferência leva só o local de destino', () => {
    expect(
      montarMovimento('TRANSFERENCIA_LOCAL', alvos, dados({ localParaId: LOCAL_B }), []),
    ).toEqual({
      tipo: 'TRANSFERENCIA_LOCAL',
      unidades: [UNIDADE],
      saldos: [],
      localParaId: LOCAL_B,
    })
  })

  it('mudança de condição leva a nova condição, o motivo e as fotos', () => {
    const corpo = montarMovimento(
      'MUDANCA_CONDICAO',
      alvos,
      dados({ condicaoPara: 'DESGASTADA', motivo: '  Barra   solta ' }),
      [FOTO],
    )
    expect(corpo).toMatchObject({
      tipo: 'MUDANCA_CONDICAO',
      condicaoPara: 'DESGASTADA',
      motivo: 'Barra solta',
      fotoIds: [FOTO],
    })
  })

  it('tipos sem foto não mandam fotoIds do usuário', () => {
    const corpo = montarMovimento('EXTRAVIO', alvos, dados({ motivo: 'Não voltou do evento' }), [
      FOTO,
    ])
    expect(corpo).toMatchObject({ tipo: 'EXTRAVIO', motivo: 'Não voltou do evento' })
    expect(corpo && 'fotoIds' in corpo).toBe(false)
  })

  it('retorno para higienização não manda local; direto ao local manda', () => {
    const higiene = montarMovimento(
      'RETORNO',
      alvos,
      dados({ destino: 'HIGIENIZACAO', localParaId: LOCAL_B }),
      [],
    )
    expect(higiene).toMatchObject({ destino: 'HIGIENIZACAO', localParaId: null })
    const direto = montarMovimento(
      'RETORNO',
      alvos,
      dados({ destino: 'DISPONIVEL', localParaId: LOCAL_B }),
      [],
    )
    expect(direto).toMatchObject({ destino: 'DISPONIVEL', localParaId: LOCAL_B })
  })

  it('formulário inválido não vira corpo', () => {
    expect(montarMovimento('TRANSFERENCIA_LOCAL', alvos, dados(), [])).toBeNull()
    expect(montarMovimento('RESTAURACAO', alvos, dados({ condicaoPara: 'USADA' }), [])).toBeNull()
  })

  it('a baixa leva o motivo, a observação e as fotos', () => {
    expect(
      montarBaixa(alvos, dados({ motivoBaixa: 'AVARIA', motivo: 'Rasgou na barra' }), [FOTO]),
    ).toEqual({
      unidades: [UNIDADE],
      saldos: [],
      motivoBaixa: 'AVARIA',
      motivo: 'Rasgou na barra',
      fotoIds: [FOTO],
    })
    expect(montarBaixa(alvos, dados({ motivoBaixa: 'AVARIA' }), [])?.motivo).toBeNull()
    expect(montarBaixa(alvos, dados(), [])).toBeNull()
  })
})

describe('balde de saldo (quantidade)', () => {
  const VARIANTE = '00000000-0000-4000-8000-0000000000c1'
  const balde = (extra: Partial<AlvoMovimento> = {}): AlvoMovimento => ({
    rotulo: 'Capelo 58 Preto',
    rastreio: 'QUANTIDADE',
    unidades: [],
    saldos: [
      {
        varianteId: VARIANTE,
        condicao: 'USADA',
        statusDe: 'DISPONIVEL',
        localDeId: LOCAL_A,
        qtd: 1,
      },
    ],
    estado: { condicao: 'USADA', status: 'DISPONIVEL', localId: LOCAL_A },
    reavaliacaoPendente: false,
    maxQtd: 40,
    ...extra,
  })

  it('começa com a quantidade em 1', () => {
    expect(valoresIniciaisDoMovimento('SAIDA', balde())).toMatchObject({ qtd: 1 })
    expect(valoresIniciaisDoMovimento('SAIDA', alvo('USADA', 'DISPONIVEL'))).not.toHaveProperty(
      'qtd',
    )
  })

  it('a quantidade vai de 1 até o tamanho do balde', () => {
    const a = balde()
    const base = dados({ destino: 'EM_USO' })
    expect(erros('SAIDA', a, { ...base, qtd: 40 })).toEqual([])
    expect(erros('SAIDA', a, { ...base, qtd: 41 })).toEqual([
      { path: 'qtd', message: 'Só há 40 peças aqui' },
    ])
    expect(erros('SAIDA', a, { ...base, qtd: 0 })[0]?.path).toBe('qtd')
    expect(erros('SAIDA', a, { ...base, qtd: 2.5 })[0]?.path).toBe('qtd')
    expect(erros('SAIDA', a, { ...base, qtd: null })).toEqual([
      { path: 'qtd', message: 'Informe a quantidade' },
    ])
  })

  it('o corpo leva a quantidade escolhida no balde', () => {
    const a = balde()
    const corpo = montarMovimento('SAIDA', a, dados({ destino: 'EM_USO', qtd: 12 }), [])
    expect(corpo?.saldos).toEqual([
      {
        varianteId: VARIANTE,
        condicao: 'USADA',
        statusDe: 'DISPONIVEL',
        localDeId: LOCAL_A,
        qtd: 12,
      },
    ])
  })

  it('a baixa também leva a quantidade escolhida', () => {
    const corpo = montarBaixa(balde(), dados({ motivoBaixa: 'DESGASTE', qtd: 3 }), [])
    expect(corpo?.saldos[0]?.qtd).toBe(3)
  })
})
