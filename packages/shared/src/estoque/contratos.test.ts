import { describe, expect, it } from 'vitest'
import {
  abrirContagemSchema,
  cancelarContagemSchema,
  contagemResumoSchema,
  encerrarContagemSchema,
  itemContagemSchema,
  leiturasSchema,
  listarItensContagemQuerySchema,
  origemRefDaContagem,
  quantidadesSchema,
  removerLeiturasSchema,
  resumoVazio,
} from './contagem.schemas'
import { ROTULO_RECORTE, ROTULO_SITUACAO_ITEM, ROTULO_STATUS_CONTAGEM } from './enums'
import { calcularMontaveis } from './montaveis'
import { montaveisDoKitSchema, montaveisQuerySchema } from './montaveis.schemas'
import { faixaDaFila, painelQuerySchema, resumoEstoqueSchema } from './painel.schemas'
import { alertaMinimoSchema } from './alertas'

const ID = '0b9c7a8e-2f4d-4c1a-9e3b-5d6f7a8b9c0d'
const ID2 = '1c0d8b9f-3a5e-4d2b-8f4c-6e7a8b9c0d1e'

function caminhos(resultado: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) {
  return (resultado.error?.issues ?? []).map((issue) => issue.path.join('.'))
}

describe('rótulos do estoque', () => {
  it('em pt-BR', () => {
    expect(ROTULO_STATUS_CONTAGEM.EM_REVISAO).toBe('Em revisão')
    expect(ROTULO_SITUACAO_ITEM).toEqual({
      OK: 'Confere',
      FALTA: 'Falta',
      SOBRA: 'Sobra',
      LOCAL: 'Local diferente',
      PENDENCIA: 'Pendência',
      ALTERADO: 'Mudou durante a contagem',
    })
    expect(ROTULO_RECORTE).toEqual({ AGORA: 'Em estoque agora', ACERVO: 'Acervo apto total' })
  })
})

describe('abrirContagemSchema', () => {
  it('exige local ou tipo, com o erro em localId', () => {
    const r = abrirContagemSchema.safeParse({ localId: null, tipoPecaId: null })
    expect(r.success).toBe(false)
    expect(caminhos(r)).toEqual(['localId'])
    expect(r.error?.issues[0]?.message).toBe('Escolha um local ou um tipo de peça')
  })

  it('cega por padrão e observação vazia vira nula', () => {
    expect(abrirContagemSchema.parse({ localId: ID, tipoPecaId: null, obs: '  ' })).toEqual({
      localId: ID,
      tipoPecaId: null,
      cega: true,
      obs: null,
    })
    expect(abrirContagemSchema.parse({ localId: null, tipoPecaId: ID, cega: false }).cega).toBe(
      false,
    )
  })
})

describe('leiturasSchema', () => {
  it('normaliza e recusa código repetido', () => {
    const r = leiturasSchema.safeParse({ localId: ID, codigos: ['ac-0500', 'AC-0500 '] })
    expect(r.success).toBe(false)
    expect(caminhos(r)).toEqual(['codigos.1'])
    expect(leiturasSchema.parse({ localId: ID, codigos: [' ac-0500'] }).codigos).toEqual([
      'AC-0500',
    ])
  })

  it('de 1 a 50 códigos', () => {
    expect(leiturasSchema.safeParse({ localId: ID, codigos: [] }).success).toBe(false)
    const muitos = Array.from({ length: 51 }, (_, i) => `AC-${1000 + i}`)
    expect(leiturasSchema.safeParse({ localId: ID, codigos: muitos }).success).toBe(false)
  })

  it('remover leituras sem repetição', () => {
    expect(removerLeiturasSchema.safeParse({ unidadeIds: [ID, ID] }).success).toBe(false)
    expect(removerLeiturasSchema.safeParse({ unidadeIds: [ID, ID2] }).success).toBe(true)
  })
})

describe('quantidadesSchema', () => {
  const linha = { varianteId: ID, condicao: 'NOVA', localId: ID2, qtdContada: 0 }

  it('aceita zero e recusa negativo', () => {
    expect(quantidadesSchema.safeParse({ itens: [linha] }).success).toBe(true)
    const r = quantidadesSchema.safeParse({ itens: [{ ...linha, qtdContada: -1 }] })
    expect(caminhos(r)).toEqual(['itens.0.qtdContada'])
  })

  it('recusa o mesmo balde duas vezes', () => {
    const r = quantidadesSchema.safeParse({ itens: [linha, { ...linha, qtdContada: 3 }] })
    expect(caminhos(r)).toEqual(['itens.1.varianteId'])
  })
})

describe('encerrar, cancelar e listar', () => {
  it('encerrar sem zero explícito por padrão', () => {
    expect(encerrarContagemSchema.parse({})).toEqual({ naoContadosComoZero: false })
  })

  it('cancelar exige motivo', () => {
    expect(caminhos(cancelarContagemSchema.safeParse({ motivo: ' ' }))).toEqual(['motivo'])
  })

  it('filtro de itens por situação', () => {
    expect(listarItensContagemQuerySchema.parse({ situacao: 'FALTA' }).situacao).toBe('FALTA')
    expect(listarItensContagemQuerySchema.safeParse({ situacao: 'X' }).success).toBe(false)
  })

  it('origemRef da aprovação', () => {
    expect(origemRefDaContagem(ID)).toBe(`contagem:${ID}`)
  })
})

describe('respostas na cega aberta', () => {
  it('resumo da contagem sem progresso nem divergências', () => {
    const r = contagemResumoSchema.safeParse({
      id: ID,
      numero: 1,
      status: 'ABERTA',
      escopo: { local: { id: ID2, caminho: 'Sala > Arara B' }, tipoPeca: null },
      cega: true,
      abertaEm: '2026-12-18T10:00:00.000Z',
      abertaPor: { id: ID, nome: 'Ana' },
    })
    expect(r.success).toBe(true)
  })

  it('item sem qtdSistema, situação e divergência', () => {
    const r = itemContagemSchema.safeParse({
      id: ID,
      origem: 'ENCONTRADO',
      rastreio: 'QUANTIDADE',
      variante: {
        id: ID,
        cor: 'Verde',
        rotulo: 'Faixa de cetim Único Verde',
        modelo: { id: ID, nome: 'Faixa de cetim' },
        tipoPeca: { id: ID, nome: 'Faixa' },
        tamanho: { id: ID, rotulo: 'Único' },
      },
      unidade: null,
      condicao: 'NOVA',
      local: { id: ID2, caminho: 'Sala > Arara B' },
      localContado: { id: ID2, caminho: 'Sala > Arara B' },
      qtdContada: 4,
      contadoEm: '2026-12-18T10:00:00.000Z',
      contadoPor: { id: ID, nome: 'Ana' },
    })
    expect(r.success).toBe(true)
  })

  it('resumo vazio tem todas as situações', () => {
    expect(resumoVazio()).toEqual({
      OK: 0,
      FALTA: 0,
      SOBRA: 0,
      LOCAL: 0,
      PENDENCIA: 0,
      ALTERADO: 0,
    })
  })
})

describe('montáveis, painel e alertas', () => {
  it('o resultado do cálculo passa no schema da resposta', () => {
    const cores = calcularMontaveis([], [])
    expect(
      montaveisDoKitSchema.safeParse({
        kit: { id: ID, nome: 'Beca completa' },
        cores,
        geradoEm: '2026-12-18T10:00:00.000Z',
        amostra: { pecas: 0 },
      }).success,
    ).toBe(true)
    expect(montaveisQuerySchema.safeParse({ kitId: 'x' }).success).toBe(false)
  })

  it('meses de 1 a 36, vindos da query', () => {
    expect(painelQuerySchema.parse({ meses: '6' })).toEqual({ meses: 6 })
    expect(painelQuerySchema.parse({})).toEqual({})
    expect(caminhos(painelQuerySchema.safeParse({ meses: '0' }))).toEqual(['meses'])
    expect(caminhos(painelQuerySchema.safeParse({ meses: '37' }))).toEqual(['meses'])
  })

  it('faixas da fila', () => {
    expect([0, 2, 3, 7, 8, 30, 31, 400].map(faixaDaFila)).toEqual([
      '0-2',
      '0-2',
      '3-7',
      '3-7',
      '8-30',
      '8-30',
      '31+',
      '31+',
    ])
  })

  it('resumo sem valor do acervo para o atendente', () => {
    const base = {
      abaixoDoMinimo: 3,
      reavaliacoesPendentes: 1,
      presos: { higienizacao: 2, manutencao: 1 },
      contagensAbertas: 1,
      pecas: 300,
    }
    expect(resumoEstoqueSchema.parse(base)).toEqual(base)
    expect(resumoEstoqueSchema.parse({ ...base, valorAcervo: 1000 }).valorAcervo).toBe(1000)
  })

  it('alerta de mínimo', () => {
    expect(alertaMinimoSchema.shape.situacao.options).toEqual(['ZERADO', 'ABAIXO', 'OK'])
  })
})
