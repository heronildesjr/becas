import { describe, expect, it } from 'vitest'
import { TIPOS_COM_FOTO, MAX_BYTES_FOTO, TIPOS_FOTO } from './arquivo.schemas'
import { TIPOS_MOVIMENTO } from './enums'
import { atualizarFornecedorSchema, criarFornecedorSchema } from './fornecedor.schemas'
import { atualizarLocalSchema, criarLocalSchema } from './local.schemas'
import { listarSaldosQuerySchema } from './saldo.schemas'
import { listarUnidadesQuerySchema, separarCodigosDaConsulta } from './unidade.schemas'

const PAI = '0190a000-0000-7000-8000-0000000000a1'

describe('local', () => {
  it('cria com pai ou na raiz e normaliza o nome', () => {
    expect(
      criarLocalSchema.parse({ paiId: null, nome: '  Sala   do acervo ', tipo: 'SALA' }),
    ).toEqual({
      paiId: null,
      nome: 'Sala do acervo',
      tipo: 'SALA',
    })
    expect(criarLocalSchema.safeParse({ paiId: PAI, nome: 'Arara A', tipo: 'ARARA' }).success).toBe(
      true,
    )
  })

  it('recusa nome vazio ou longo, tipo e pai inválidos', () => {
    expect(criarLocalSchema.safeParse({ paiId: null, nome: ' ', tipo: 'SALA' }).success).toBe(false)
    expect(
      criarLocalSchema.safeParse({ paiId: null, nome: 'x'.repeat(61), tipo: 'SALA' }).success,
    ).toBe(false)
    expect(criarLocalSchema.safeParse({ paiId: null, nome: 'A', tipo: 'GALPAO' }).success).toBe(
      false,
    )
    expect(criarLocalSchema.safeParse({ paiId: 'x', nome: 'A', tipo: 'SALA' }).success).toBe(false)
  })

  it('a atualização é parcial e aceita mover para a raiz', () => {
    expect(atualizarLocalSchema.parse({ paiId: null })).toEqual({ paiId: null })
    expect(atualizarLocalSchema.parse({ ativo: false })).toEqual({ ativo: false })
    expect(atualizarLocalSchema.parse({})).toEqual({})
  })
})

describe('fornecedor', () => {
  it('contato vazio vira null', () => {
    expect(criarFornecedorSchema.parse({ nome: 'Tecidos Aurora', contato: '  ' })).toEqual({
      nome: 'Tecidos Aurora',
      contato: null,
    })
    expect(criarFornecedorSchema.safeParse({ nome: 'A', contato: null }).success).toBe(false)
    expect(
      criarFornecedorSchema.safeParse({ nome: 'Aurora', contato: 'x'.repeat(201) }).success,
    ).toBe(false)
  })

  it('atualização parcial', () => {
    expect(atualizarFornecedorSchema.parse({ ativo: false })).toEqual({ ativo: false })
  })
})

describe('listarUnidadesQuerySchema', () => {
  it('converte filtros e restringe a ordenação', () => {
    const r = listarUnidadesQuerySchema.parse({
      status: 'EM_USO',
      condicao: 'USADA',
      reavaliacao: 'true',
      sort: 'adquiridaEm',
    })
    expect(r).toMatchObject({ status: 'EM_USO', condicao: 'USADA', reavaliacao: true })
    expect(listarUnidadesQuerySchema.safeParse({ sort: 'custo' }).success).toBe(false)
    expect(listarUnidadesQuerySchema.safeParse({ status: 'PERDIDA' }).success).toBe(false)
  })

  it('aceita até 100 códigos separados por vírgula', () => {
    const cem = Array.from({ length: 100 }, (_, i) => `AC-${1000 + i}`).join(',')
    expect(listarUnidadesQuerySchema.safeParse({ codigos: cem }).success).toBe(true)
    const cento = `${cem},AC-9999`
    expect(listarUnidadesQuerySchema.safeParse({ codigos: cento }).success).toBe(false)
  })
})

describe('separarCodigosDaConsulta', () => {
  it('normaliza e descarta vazios', () => {
    expect(separarCodigosDaConsulta(' ac-1 ,, b0000018,')).toEqual(['AC-1', 'B0000018'])
    expect(separarCodigosDaConsulta('')).toEqual([])
  })
})

describe('listarSaldosQuerySchema', () => {
  it('converte comSaldo', () => {
    expect(listarSaldosQuerySchema.parse({ comSaldo: 'true' }).comSaldo).toBe(true)
    expect(listarSaldosQuerySchema.safeParse({ sort: 'qtd' }).success).toBe(false)
  })
})

describe('arquivos', () => {
  it('limites e tipos de foto', () => {
    expect([...TIPOS_FOTO]).toEqual(['image/jpeg', 'image/png', 'image/webp'])
    expect(MAX_BYTES_FOTO).toBe(2_097_152)
    expect([...TIPOS_COM_FOTO]).toEqual([
      'MUDANCA_CONDICAO',
      'RESTAURACAO',
      'ENVIO_MANUTENCAO',
      'BAIXA',
    ])
    for (const tipo of TIPOS_COM_FOTO) expect(TIPOS_MOVIMENTO).toContain(tipo)
  })
})
