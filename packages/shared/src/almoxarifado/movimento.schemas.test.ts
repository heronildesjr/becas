import { describe, expect, it } from 'vitest'
import { TIPOS_MOVIMENTO_MANUAL } from './enums'
import {
  alvoSaldoSchema,
  alvosSchema,
  baixarSchema,
  listarMovimentosQuerySchema,
  movimentarSchema,
} from './movimento.schemas'

const U1 = '0190a000-0000-7000-8000-000000000001'
const U2 = '0190a000-0000-7000-8000-000000000002'
const LOCAL = '0190a000-0000-7000-8000-0000000000a1'
const VARIANTE = '0190a000-0000-7000-8000-0000000000b1'
const FOTO1 = '0190a000-0000-7000-8000-0000000000f1'
const FOTO2 = '0190a000-0000-7000-8000-0000000000f2'
const FOTO3 = '0190a000-0000-7000-8000-0000000000f3'
const FOTO4 = '0190a000-0000-7000-8000-0000000000f4'

const alvo = { unidades: [U1] }

function caminhos(r: {
  success: boolean
  error?: { issues: { path: PropertyKey[] }[] }
}): string[] {
  return (r.error?.issues ?? []).map((i) => i.path.join('.'))
}

describe('movimentarSchema: um caso válido por tipo', () => {
  const validos: Record<(typeof TIPOS_MOVIMENTO_MANUAL)[number], Record<string, unknown>> = {
    SAIDA: { tipo: 'SAIDA', ...alvo, destino: 'SEPARADA', motivo: null },
    RETORNO: { tipo: 'RETORNO', ...alvo, destino: 'DISPONIVEL', localParaId: LOCAL, motivo: null },
    TRANSFERENCIA_LOCAL: { tipo: 'TRANSFERENCIA_LOCAL', ...alvo, localParaId: LOCAL },
    MUDANCA_CONDICAO: {
      tipo: 'MUDANCA_CONDICAO',
      ...alvo,
      condicaoPara: 'USADA',
      motivo: 'Desgaste natural',
      fotoIds: [FOTO1],
    },
    RESTAURACAO: {
      tipo: 'RESTAURACAO',
      ...alvo,
      condicaoPara: 'SEMINOVA',
      motivo: 'Costura refeita',
      fotoIds: [],
    },
    ENVIO_HIGIENIZACAO: { tipo: 'ENVIO_HIGIENIZACAO', ...alvo },
    RETORNO_HIGIENIZACAO: { tipo: 'RETORNO_HIGIENIZACAO', ...alvo, localParaId: LOCAL },
    ENVIO_MANUTENCAO: {
      tipo: 'ENVIO_MANUTENCAO',
      ...alvo,
      motivo: 'Zíper quebrado',
      fotoIds: [FOTO1, FOTO2, FOTO3],
    },
    RETORNO_MANUTENCAO: {
      tipo: 'RETORNO_MANUTENCAO',
      ...alvo,
      localParaId: LOCAL,
      motivo: 'Consertada',
    },
    EXTRAVIO: { tipo: 'EXTRAVIO', ...alvo, motivo: 'Não voltou da formatura' },
  }

  it.each(TIPOS_MOVIMENTO_MANUAL)('aceita %s', (tipo) => {
    const r = movimentarSchema.safeParse(validos[tipo])
    expect(r.success, JSON.stringify(r.error?.issues)).toBe(true)
    if (r.success) expect(r.data.tipo).toBe(tipo)
  })

  it('preenche os padrões de saída: motivo nulo, fotos e alvos vazios', () => {
    const r = movimentarSchema.parse({
      tipo: 'ENVIO_HIGIENIZACAO',
      unidades: [U1],
    })
    expect(r).toEqual({ tipo: 'ENVIO_HIGIENIZACAO', unidades: [U1], saldos: [], motivo: null })
    const m = movimentarSchema.parse({
      ...validos.MUDANCA_CONDICAO,
      fotoIds: undefined,
      motivo: '  ',
    })
    expect(m).toMatchObject({ motivo: null, fotoIds: [] })
  })

  it('recusa tipo que não é manual', () => {
    for (const tipo of ['BAIXA', 'AJUSTE_INVENTARIO', 'ENTRADA_COMPRA', 'ENTRADA_LEGADO', 'X']) {
      expect(movimentarSchema.safeParse({ tipo, ...alvo }).success, tipo).toBe(false)
    }
    expect(movimentarSchema.safeParse({ ...alvo }).success).toBe(false)
  })
})

describe('movimentarSchema: regras de cada ramo', () => {
  it('RESTAURACAO para NOVA é rejeitada pelo schema, e para pior não existe no tipo', () => {
    const base = { tipo: 'RESTAURACAO', ...alvo, motivo: 'Lavagem especial' }
    expect(movimentarSchema.safeParse({ ...base, condicaoPara: 'NOVA' }).success).toBe(false)
    expect(movimentarSchema.safeParse({ ...base, condicaoPara: 'INSERVIVEL' }).success).toBe(false)
    expect(movimentarSchema.safeParse({ ...base, condicaoPara: 'DESGASTADA' }).success).toBe(true)
  })

  it('RESTAURACAO, ENVIO_MANUTENCAO e EXTRAVIO exigem motivo', () => {
    expect(
      movimentarSchema.safeParse({ tipo: 'RESTAURACAO', ...alvo, condicaoPara: 'USADA' }).success,
    ).toBe(false)
    expect(movimentarSchema.safeParse({ tipo: 'ENVIO_MANUTENCAO', ...alvo }).success).toBe(false)
    expect(movimentarSchema.safeParse({ tipo: 'EXTRAVIO', ...alvo, motivo: 'ab' }).success).toBe(
      false,
    )
    expect(movimentarSchema.safeParse({ tipo: 'EXTRAVIO', ...alvo, motivo: null }).success).toBe(
      false,
    )
  })

  it('RETORNO para DISPONIVEL sem local é rejeitado no campo localParaId', () => {
    const r = movimentarSchema.safeParse({ tipo: 'RETORNO', ...alvo, destino: 'DISPONIVEL' })
    expect(r.success).toBe(false)
    expect(caminhos(r)).toEqual(['localParaId'])
    const nulo = movimentarSchema.safeParse({
      tipo: 'RETORNO',
      ...alvo,
      destino: 'DISPONIVEL',
      localParaId: null,
    })
    expect(caminhos(nulo)).toEqual(['localParaId'])
    expect(
      movimentarSchema.safeParse({ tipo: 'RETORNO', ...alvo, destino: 'HIGIENIZACAO' }).success,
    ).toBe(true)
  })

  it('SAIDA aceita só SEPARADA e EM_USO; RETORNO só HIGIENIZACAO e DISPONIVEL', () => {
    expect(movimentarSchema.safeParse({ tipo: 'SAIDA', ...alvo, destino: 'EM_USO' }).success).toBe(
      true,
    )
    expect(movimentarSchema.safeParse({ tipo: 'SAIDA', ...alvo, destino: 'BAIXADA' }).success).toBe(
      false,
    )
    expect(movimentarSchema.safeParse({ tipo: 'SAIDA', ...alvo }).success).toBe(false)
    expect(
      movimentarSchema.safeParse({
        tipo: 'RETORNO',
        ...alvo,
        destino: 'EM_USO',
        localParaId: LOCAL,
      }).success,
    ).toBe(false)
  })

  it('os tipos com destino em local exigem localParaId', () => {
    for (const tipo of ['TRANSFERENCIA_LOCAL', 'RETORNO_HIGIENIZACAO', 'RETORNO_MANUTENCAO']) {
      const r = movimentarSchema.safeParse({ tipo, ...alvo })
      expect(r.success, tipo).toBe(false)
      expect(caminhos(r)).toEqual(['localParaId'])
    }
  })

  it('sem nenhum alvo é rejeitado em unidades', () => {
    const r = movimentarSchema.safeParse({ tipo: 'ENVIO_HIGIENIZACAO', unidades: [], saldos: [] })
    expect(r.success).toBe(false)
    expect(caminhos(r)).toEqual(['unidades'])
    expect(movimentarSchema.safeParse({ tipo: 'ENVIO_HIGIENIZACAO' }).success).toBe(false)
  })

  it('aceita só saldos, sem unidades', () => {
    const r = movimentarSchema.safeParse({
      tipo: 'ENVIO_HIGIENIZACAO',
      saldos: [
        {
          varianteId: VARIANTE,
          condicao: 'USADA',
          statusDe: 'DISPONIVEL',
          localDeId: LOCAL,
          qtd: 4,
        },
      ],
    })
    expect(r.success).toBe(true)
  })

  it('mais de 3 fotos e foto repetida são rejeitadas', () => {
    const base = { tipo: 'ENVIO_MANUTENCAO', ...alvo, motivo: 'Zíper quebrado' }
    expect(
      movimentarSchema.safeParse({ ...base, fotoIds: [FOTO1, FOTO2, FOTO3, FOTO4] }).success,
    ).toBe(false)
    expect(movimentarSchema.safeParse({ ...base, fotoIds: [FOTO1, FOTO1] }).success).toBe(false)
    expect(movimentarSchema.safeParse({ ...base, fotoIds: ['x'] }).success).toBe(false)
  })

  it('unidade repetida e mais de 200 unidades são rejeitadas', () => {
    const base = { tipo: 'ENVIO_HIGIENIZACAO' }
    expect(movimentarSchema.safeParse({ ...base, unidades: [U1, U1] }).success).toBe(false)
    const muitas = Array.from(
      { length: 201 },
      (_, i) => `0190a000-0000-7000-8000-${String(i).padStart(12, '0')}`,
    )
    expect(movimentarSchema.safeParse({ ...base, unidades: muitas }).success).toBe(false)
    expect(movimentarSchema.safeParse({ ...base, unidades: muitas.slice(0, 200) }).success).toBe(
      true,
    )
  })

  it('apara o motivo e recusa motivo curto demais', () => {
    const r = movimentarSchema.parse({
      tipo: 'EXTRAVIO',
      ...alvo,
      motivo: '  Perdida   na   festa ',
    })
    expect(r).toMatchObject({ motivo: 'Perdida na festa' })
    expect(
      movimentarSchema.safeParse({ tipo: 'SAIDA', ...alvo, destino: 'EM_USO', motivo: 'ab' })
        .success,
    ).toBe(false)
  })
})

describe('alvoSaldoSchema', () => {
  const base = { varianteId: VARIANTE, condicao: 'USADA', qtd: 3 }

  it('DISPONIVEL exige local e os demais status não têm local', () => {
    expect(
      alvoSaldoSchema.safeParse({ ...base, statusDe: 'DISPONIVEL', localDeId: LOCAL }).success,
    ).toBe(true)
    const semLocal = alvoSaldoSchema.safeParse({ ...base, statusDe: 'DISPONIVEL', localDeId: null })
    expect(semLocal.success).toBe(false)
    expect(caminhos(semLocal)).toEqual(['localDeId'])
    for (const statusDe of ['EM_USO', 'HIGIENIZACAO', 'MANUTENCAO']) {
      expect(alvoSaldoSchema.safeParse({ ...base, statusDe, localDeId: null }).success).toBe(true)
      expect(alvoSaldoSchema.safeParse({ ...base, statusDe, localDeId: LOCAL }).success).toBe(false)
    }
  })

  it('recusa status que não existe em saldo e quantidade fora do limite', () => {
    for (const statusDe of ['SEPARADA', 'EXTRAVIADA', 'BAIXADA']) {
      expect(alvoSaldoSchema.safeParse({ ...base, statusDe, localDeId: null }).success).toBe(false)
    }
    const ok = { ...base, statusDe: 'EM_USO', localDeId: null }
    expect(alvoSaldoSchema.safeParse({ ...ok, qtd: 0 }).success).toBe(false)
    expect(alvoSaldoSchema.safeParse({ ...ok, qtd: 5001 }).success).toBe(false)
    expect(alvoSaldoSchema.safeParse({ ...ok, qtd: 1.5 }).success).toBe(false)
    expect(alvoSaldoSchema.safeParse({ ...ok, qtd: 5000 }).success).toBe(true)
  })
})

describe('alvosSchema', () => {
  it('exige pelo menos um alvo', () => {
    expect(alvosSchema.safeParse({ unidades: [], saldos: [] }).success).toBe(false)
    expect(alvosSchema.parse({ unidades: [U1, U2] }).saldos).toEqual([])
  })
})

describe('baixarSchema', () => {
  it('exige motivo da baixa e algum alvo', () => {
    expect(
      baixarSchema.safeParse({ ...alvo, motivoBaixa: 'AVARIA', motivo: 'Rasgou' }).success,
    ).toBe(true)
    expect(baixarSchema.safeParse({ ...alvo }).success).toBe(false)
    expect(baixarSchema.safeParse({ ...alvo, motivoBaixa: 'FURTO' }).success).toBe(false)
    expect(baixarSchema.safeParse({ unidades: [], motivoBaixa: 'VENDA' }).success).toBe(false)
  })

  it('limita as fotos', () => {
    const fotoIds = [FOTO1, FOTO2, FOTO3, FOTO4]
    expect(baixarSchema.safeParse({ ...alvo, motivoBaixa: 'VENDA', fotoIds }).success).toBe(false)
    expect(baixarSchema.parse({ ...alvo, motivoBaixa: 'VENDA' })).toMatchObject({
      motivo: null,
      fotoIds: [],
    })
  })
})

describe('listarMovimentosQuerySchema', () => {
  it('ordena do mais recente para o mais antigo por padrão', () => {
    expect(listarMovimentosQuerySchema.parse({})).toMatchObject({ order: 'desc', page: 1 })
    expect(listarMovimentosQuerySchema.parse({ order: 'asc' }).order).toBe('asc')
  })

  it('converte os filtros', () => {
    const r = listarMovimentosQuerySchema.parse({ tipo: 'BAIXA', comFotos: 'true', unidadeId: U1 })
    expect(r).toMatchObject({ tipo: 'BAIXA', comFotos: true, unidadeId: U1 })
    expect(listarMovimentosQuerySchema.safeParse({ tipo: 'X' }).success).toBe(false)
    expect(listarMovimentosQuerySchema.safeParse({ sort: 'qtd' }).success).toBe(false)
  })
})
