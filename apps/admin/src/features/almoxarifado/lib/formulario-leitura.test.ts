import { describe, expect, it } from 'vitest'
import {
  OPERACOES_DE_LEITURA,
  ROTULO_OPERACAO_DE_LEITURA,
  camposDaOperacao,
  condicoesDoLote,
  motivoObrigatorioNaLeitura,
  schemaDaLeitura,
  valoresIniciaisDaLeitura,
} from './formulario-leitura'

const LOCAL = '00000000-0000-4000-8000-0000000000a1'

function erros(
  tipo: Parameters<typeof schemaDaLeitura>[0],
  obrigatorio: boolean,
  extra: Partial<ReturnType<typeof valoresIniciaisDaLeitura>>,
) {
  const r = schemaDaLeitura(tipo, obrigatorio).safeParse({
    ...valoresIniciaisDaLeitura(),
    ...extra,
  })
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`)
}

describe('operações da leitura', () => {
  it('toda operação tem rótulo', () => {
    for (const tipo of OPERACOES_DE_LEITURA) expect(ROTULO_OPERACAO_DE_LEITURA[tipo]).not.toBe('')
  })

  it('campos por operação', () => {
    expect(camposDaOperacao('SAIDA')).toEqual({ destino: true, condicao: false, fotos: false })
    expect(camposDaOperacao('MUDANCA_CONDICAO')).toEqual({
      destino: false,
      condicao: true,
      fotos: true,
    })
    expect(camposDaOperacao('TRANSFERENCIA_LOCAL').fotos).toBe(false)
    expect(camposDaOperacao('ENVIO_MANUTENCAO').fotos).toBe(true)
  })

  it('condições do lote nunca incluem Nova', () => {
    expect(condicoesDoLote()).not.toContain('NOVA')
    expect(condicoesDoLote()).toContain('DESGASTADA')
  })
})

describe('motivo obrigatório', () => {
  it('manutenção, restauração e extravio sempre', () => {
    for (const tipo of ['ENVIO_MANUTENCAO', 'RESTAURACAO', 'EXTRAVIO'] as const) {
      expect(motivoObrigatorioNaLeitura(tipo, '', [])).toBe(true)
    }
    expect(motivoObrigatorioNaLeitura('SAIDA', '', [])).toBe(false)
  })

  it('mudança de condição só quando alguma peça muda de condição', () => {
    expect(
      motivoObrigatorioNaLeitura('MUDANCA_CONDICAO', 'DESGASTADA', [{ condicao: 'USADA' }]),
    ).toBe(true)
    expect(motivoObrigatorioNaLeitura('MUDANCA_CONDICAO', 'USADA', [{ condicao: 'USADA' }])).toBe(
      false,
    )
    expect(motivoObrigatorioNaLeitura('MUDANCA_CONDICAO', '', [{ condicao: 'USADA' }])).toBe(false)
  })
})

describe('schemaDaLeitura', () => {
  it('saída pede o destino', () => {
    expect(erros('SAIDA', false, {})).toEqual(['destino: Escolha o destino'])
    expect(erros('SAIDA', false, { destino: 'EM_USO' })).toEqual([])
  })

  it('transferência pede o local; retorno ao local só com destino disponível', () => {
    expect(erros('TRANSFERENCIA_LOCAL', false, {})).toEqual(['localParaId: Escolha o local'])
    expect(erros('RETORNO', false, { destino: 'HIGIENIZACAO' })).toEqual([])
    expect(erros('RETORNO', false, { destino: 'DISPONIVEL' })).toEqual([
      'localParaId: Escolha o local',
    ])
    expect(erros('RETORNO', false, { destino: 'DISPONIVEL', localParaId: LOCAL })).toEqual([])
  })

  it('condição e motivo', () => {
    expect(erros('RESTAURACAO', true, {})).toEqual([
      'condicaoPara: Escolha a condição',
      'motivo: Informe o motivo (pelo menos 3 caracteres)',
    ])
    expect(erros('RESTAURACAO', true, { condicaoPara: 'USADA', motivo: ' ajuste ' })).toEqual([])
    expect(erros('SAIDA', false, { destino: 'EM_USO', motivo: 'ab' })).toEqual([
      'motivo: O motivo deve ter pelo menos 3 caracteres',
    ])
  })
})
