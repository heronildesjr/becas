import { describe, expect, it } from 'vitest'
import { DESCRICAO_PAPEL, PAPEIS_EQUIPE } from '../auth/papeis'
import { podeEscreverCatalogo } from './permissoes'

describe('permissões do catálogo', () => {
  it('só o ADMIN escreve estrutura', () => {
    for (const recurso of ['grades', 'tipos', 'kits'] as const) {
      expect(podeEscreverCatalogo('ADMIN', recurso)).toBe(true)
      expect(podeEscreverCatalogo('ALMOXARIFE', recurso)).toBe(false)
      expect(podeEscreverCatalogo('ATENDENTE', recurso)).toBe(false)
    }
  })

  it('ADMIN e ALMOXARIFE escrevem modelos e variantes', () => {
    for (const recurso of ['modelos', 'variantes'] as const) {
      expect(podeEscreverCatalogo('ADMIN', recurso)).toBe(true)
      expect(podeEscreverCatalogo('ALMOXARIFE', recurso)).toBe(true)
      expect(podeEscreverCatalogo('ATENDENTE', recurso)).toBe(false)
    }
  })

  it('descreve todo papel', () => {
    expect(Object.keys(DESCRICAO_PAPEL).sort()).toEqual([...PAPEIS_EQUIPE].sort())
  })
})
