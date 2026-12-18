import { describe, expect, it } from 'vitest'
import type { Local } from '@becas/shared'
import {
  localFormSchema,
  paraAtualizarLocal,
  paraCriarLocal,
  tituloDoLocal,
  valoresIniciaisLocal,
} from './local-form'

const ARARA: Local = {
  id: '00000000-0000-4000-8000-000000000001',
  paiId: '00000000-0000-4000-8000-000000000002',
  nome: 'Arara A',
  tipo: 'ARARA',
  ativo: true,
  ativoEfetivo: true,
  caminho: ['Sala', 'Arara A'],
  nivel: 2,
  unidades: 0,
  pecas: 0,
  criadoEm: '2026-12-01T10:00:00.000Z',
}

describe('formulário de local', () => {
  it('pai vazio vira raiz (null) e pai escolhido segue', () => {
    expect(paraCriarLocal({ nome: 'Sala', tipo: 'SALA', paiId: '' })).toEqual({
      nome: 'Sala',
      tipo: 'SALA',
      paiId: null,
    })
    expect(paraCriarLocal({ nome: 'Arara', tipo: 'ARARA', paiId: ARARA.id }).paiId).toBe(ARARA.id)
  })

  it('valores iniciais: novo dentro de um pai, ou os dados do local', () => {
    expect(valoresIniciaisLocal(null, ARARA.id).paiId).toBe(ARARA.id)
    expect(valoresIniciaisLocal(null, null).paiId).toBe('')
    expect(valoresIniciaisLocal(ARARA, null)).toEqual({
      nome: 'Arara A',
      tipo: 'ARARA',
      paiId: ARARA.paiId,
    })
  })

  it('editar manda só o que mudou; mover manda só o pai', () => {
    const dados = { nome: 'Arara B', tipo: 'ARARA' as const, paiId: ARARA.paiId ?? '' }
    expect(paraAtualizarLocal(dados, ARARA, 'editar')).toEqual({ nome: 'Arara B' })
    expect(paraAtualizarLocal({ ...dados, paiId: '' }, ARARA, 'mover')).toEqual({ paiId: null })
  })

  it('o schema exige nome e tipo', () => {
    expect(localFormSchema.safeParse({ nome: '  ', tipo: 'SALA', paiId: '' }).success).toBe(false)
    expect(localFormSchema.safeParse({ nome: 'Sala', tipo: 'SALA', paiId: '' }).success).toBe(true)
  })

  it('títulos por modo', () => {
    expect(tituloDoLocal('novo')).toBe('Novo local')
    expect(tituloDoLocal('mover')).toBe('Mover local')
    expect(tituloDoLocal('editar')).toBe('Editar local')
  })
})
