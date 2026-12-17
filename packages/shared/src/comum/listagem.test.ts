import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { booleanoDeQuerySchema, listQuerySchema, paginadoSchema } from './listagem'
import { listarUsuariosQuerySchema } from '../usuarios/usuario.schemas'

describe('listQuerySchema', () => {
  it('aplica os padrões', () => {
    expect(listQuerySchema.parse({})).toEqual({ page: 1, pageSize: 20, q: '', order: 'asc' })
  })

  it('converte texto em número', () => {
    const r = listQuerySchema.parse({ page: '3', pageSize: '50', order: 'desc', sort: 'nome' })
    expect(r).toMatchObject({ page: 3, pageSize: 50, order: 'desc', sort: 'nome' })
  })

  it('rejeita página e tamanho fora dos limites', () => {
    expect(listQuerySchema.safeParse({ page: '0' }).success).toBe(false)
    expect(listQuerySchema.safeParse({ pageSize: '101' }).success).toBe(false)
    expect(listQuerySchema.safeParse({ pageSize: '0' }).success).toBe(false)
    expect(listQuerySchema.safeParse({ page: '1.5' }).success).toBe(false)
  })
})

describe('paginadoSchema', () => {
  it('valida itens e meta', () => {
    const schema = paginadoSchema(z.object({ id: z.number() }))
    const ok = schema.safeParse({
      data: [{ id: 1 }],
      meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
    })
    expect(ok.success).toBe(true)
    expect(schema.safeParse({ data: [{ id: 'a' }], meta: {} }).success).toBe(false)
  })
})

describe('listarUsuariosQuerySchema', () => {
  it('converte ativo e restringe a ordenação', () => {
    expect(listarUsuariosQuerySchema.parse({ ativo: 'false', papel: 'ADMIN' })).toMatchObject({
      ativo: false,
      papel: 'ADMIN',
    })
    expect(listarUsuariosQuerySchema.safeParse({ sort: 'senhaHash' }).success).toBe(false)
    expect(listarUsuariosQuerySchema.safeParse({ sort: 'criadoEm' }).success).toBe(true)
    expect(listarUsuariosQuerySchema.safeParse({ ativo: 'talvez' }).success).toBe(false)
  })
})

describe('booleanoDeQuerySchema', () => {
  it('converte true e false e rejeita o resto', () => {
    expect(booleanoDeQuerySchema.parse('true')).toBe(true)
    expect(booleanoDeQuerySchema.parse('false')).toBe(false)
    expect(booleanoDeQuerySchema.safeParse('1').success).toBe(false)
  })
})
