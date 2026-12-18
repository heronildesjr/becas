import { describe, expect, it } from 'vitest'
import { MAX_BYTES_CSV } from '@becas/shared'
import { ErroApi } from '@/lib/http-error'
import {
  chaveDaPrevia,
  decodificarCsv,
  interpretarFalhaDeImportacao,
  separarErrosDeLinhas,
  validarArquivoCsv,
  validarTextoCsv,
} from './ler-csv'

describe('decodificarCsv', () => {
  it('lê UTF-8 e tira o BOM', () => {
    const bytes = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode('Único;ação')])
    expect(decodificarCsv(bytes)).toEqual({ texto: 'Único;ação', codificacao: 'utf-8' })
  })

  it('cai para windows-1252 quando há byte inválido em UTF-8', () => {
    // "Único" em windows-1252: 0xDA 'n' 'i' 'c' 'o'
    const bytes = new Uint8Array([0xda, 0x6e, 0x69, 0x63, 0x6f])
    expect(decodificarCsv(bytes)).toEqual({ texto: 'Único', codificacao: 'windows-1252' })
  })
})

describe('validarArquivoCsv', () => {
  it('recusa vazio e acima do limite', () => {
    expect(validarArquivoCsv({ name: 'a.csv', size: 0 })).toMatch(/vazio/)
    expect(validarArquivoCsv({ name: 'a.csv', size: MAX_BYTES_CSV + 1 })).toMatch(/1 MB/)
    expect(validarArquivoCsv({ name: 'a.csv', size: 100 })).toBeNull()
  })
})

describe('validarTextoCsv', () => {
  it('mede em bytes UTF-8, não em caracteres', () => {
    // 600 mil caracteres com acento: 600 KB em windows-1252, 1,2 MB em UTF-8
    expect(validarTextoCsv('ã'.repeat(600_000))).toMatch(/1 MB/)
    expect(validarTextoCsv('a'.repeat(600_000))).toBeNull()
    expect(validarTextoCsv('a'.repeat(MAX_BYTES_CSV))).toBeNull()
    expect(validarTextoCsv('a'.repeat(MAX_BYTES_CSV + 1))).toMatch(/1 MB/)
  })
})

describe('separarErrosDeLinhas', () => {
  it('agrupa linhas.N.coluna e deixa o resto como geral', () => {
    const r = separarErrosDeLinhas([
      { path: 'linhas.12.cor', message: 'b' },
      { path: 'linhas.3.codigo', message: 'a' },
      { path: 'arquivo', message: 'geral' },
    ])
    expect(r.porLinha).toEqual([
      { numero: 3, coluna: 'codigo', mensagem: 'a' },
      { numero: 12, coluna: 'cor', mensagem: 'b' },
    ])
    expect(r.gerais).toEqual(['geral'])
  })
})

describe('interpretarFalhaDeImportacao', () => {
  it('409 que não é do arquivo segue como erro de linha', () => {
    const f = interpretarFalhaDeImportacao(
      new ErroApi(409, 'Conflito', 'CONFLITO', [
        { path: 'linhas.5.codigo', message: 'Já existe uma unidade com este código.' },
      ]),
    )
    expect(f.jaImportado).toBe(false)
    expect(f.porLinha).toEqual([
      { numero: 5, coluna: 'codigo', mensagem: 'Já existe uma unidade com este código.' },
    ])
  })

  it('409 usa details.arquivo', () => {
    const f = interpretarFalhaDeImportacao(
      new ErroApi(409, 'Conflito', 'CONFLITO', [
        { path: 'arquivo', message: 'Já importado no lote 7.' },
      ]),
    )
    expect(f).toMatchObject({ mensagem: 'Já importado no lote 7.', jaImportado: true })
  })
  it('413 e 415 têm texto próprio', () => {
    expect(interpretarFalhaDeImportacao(new ErroApi(413, 'x')).mensagem).toMatch(/grande demais/)
    expect(interpretarFalhaDeImportacao(new ErroApi(415, 'x')).mensagem).toMatch(/CSV/)
  })
  it('400 com linhas devolve os erros por linha', () => {
    const f = interpretarFalhaDeImportacao(
      new ErroApi(400, 'Validação', 'VALIDACAO', [{ path: 'linhas.2.cor', message: 'Cor?' }]),
    )
    expect(f.porLinha).toHaveLength(1)
    expect(f.jaImportado).toBe(false)
  })
})

describe('chaveDaPrevia', () => {
  const arq = { nome: 'a.csv', tamanho: 10, ultimaAlteracao: 1 }
  it('muda quando um parâmetro muda', () => {
    const base = { tipo: 'LEGADO' as const, data: '2026-12-01' }
    expect(chaveDaPrevia(base, arq)).toBe(chaveDaPrevia({ ...base }, arq))
    expect(chaveDaPrevia(base, arq)).not.toBe(chaveDaPrevia({ ...base, obs: 'x' }, arq))
  })
})
