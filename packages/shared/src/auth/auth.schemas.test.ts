import { describe, expect, it } from 'vitest'
import { alterarSenhaSchema, emailSchema, loginSchema, senhaSchema } from './auth.schemas'
import { atualizarUsuarioSchema, criarUsuarioSchema } from '../usuarios/usuario.schemas'

describe('emailSchema', () => {
  it('normaliza espaços e maiúsculas', () => {
    expect(emailSchema.parse('  Ana@Exemplo.COM ')).toBe('ana@exemplo.com')
  })

  it('rejeita e-mail inválido', () => {
    expect(emailSchema.safeParse('sem-arroba').success).toBe(false)
  })
})

describe('senhaSchema', () => {
  it('exige de 10 a 128 caracteres', () => {
    expect(senhaSchema.safeParse('123456789').success).toBe(false)
    expect(senhaSchema.safeParse('1234567890').success).toBe(true)
    expect(senhaSchema.safeParse('a'.repeat(128)).success).toBe(true)
    expect(senhaSchema.safeParse('a'.repeat(129)).success).toBe(false)
  })
})

describe('loginSchema', () => {
  it('normaliza o e-mail e não impõe tamanho mínimo à senha', () => {
    expect(loginSchema.parse({ email: 'A@B.CO', senha: 'x' })).toEqual({
      email: 'a@b.co',
      senha: 'x',
    })
  })

  it('rejeita senha vazia', () => {
    expect(loginSchema.safeParse({ email: 'a@b.co', senha: '' }).success).toBe(false)
  })
})

describe('alterarSenhaSchema', () => {
  it('aplica o mínimo só na nova senha', () => {
    expect(alterarSenhaSchema.safeParse({ senhaAtual: 'x', novaSenha: 'curta' }).success).toBe(
      false,
    )
    expect(
      alterarSenhaSchema.safeParse({ senhaAtual: 'x', novaSenha: 'uma-senha-longa' }).success,
    ).toBe(true)
  })
})

describe('schemas de usuário', () => {
  it('criarUsuarioSchema valida os quatro campos', () => {
    const ok = criarUsuarioSchema.safeParse({
      nome: 'Ana',
      email: 'ANA@x.com',
      papel: 'ATENDENTE',
      senha: 'senha-bem-longa',
    })
    expect(ok.success).toBe(true)
    expect(ok.data?.email).toBe('ana@x.com')
    expect(
      criarUsuarioSchema.safeParse({
        nome: 'Ana',
        email: 'a@b.co',
        papel: 'X',
        senha: 'senha-bem-longa',
      }).success,
    ).toBe(false)
  })

  it('atualizarUsuarioSchema aceita parcial e rejeita papel inválido', () => {
    expect(atualizarUsuarioSchema.safeParse({}).success).toBe(true)
    expect(atualizarUsuarioSchema.safeParse({ ativo: false }).success).toBe(true)
    expect(atualizarUsuarioSchema.safeParse({ papel: 'X' }).success).toBe(false)
  })
})
