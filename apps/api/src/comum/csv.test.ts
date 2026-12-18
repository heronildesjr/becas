import { describe, expect, it } from 'vitest'
import { ErroApi } from './erro-api'
import { MAX_LINHAS_EXPORTACAO, exigirDentroDoTeto, nomeDoArquivoCsv } from './csv'

describe('csv do servidor', () => {
  it('nome do arquivo com a data, sem acento nem espaço', () => {
    expect(nomeDoArquivoCsv('unidades', '2026-12-18')).toBe('unidades-2026-12-18.csv')
    expect(nomeDoArquivoCsv('Contagem 12: divergências', '2026-12-18')).toBe(
      'contagem-12-divergencias-2026-12-18.csv',
    )
    expect(nomeDoArquivoCsv('***', '2026-12-18')).toBe('exportacao-2026-12-18.csv')
  })

  it('teto de linhas: até 20 000 passa; acima é 409 em q', () => {
    expect(() => exigirDentroDoTeto(MAX_LINHAS_EXPORTACAO)).not.toThrow()
    let erro: unknown
    try {
      exigirDentroDoTeto(MAX_LINHAS_EXPORTACAO + 1)
    } catch (e) {
      erro = e
    }
    expect(erro).toBeInstanceOf(ErroApi)
    const api = erro as ErroApi
    expect(api.getStatus()).toBe(409)
    expect(api.detalhes?.[0]?.path).toBe('q')
    expect(api.message).toContain('filtre antes de exportar')
  })
})
