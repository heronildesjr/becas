import type { NestExpressApplication } from '@nestjs/platform-express'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { PrismaService } from '../src/prisma/prisma.service'
import { lerEntradaSeed, semearAdmin } from '../src/usuarios/semear-admin'
import { criarApp, criarUsuario } from './helpers'

const entrada = { nome: 'Administrador', email: 'Admin@Exemplo.local', senha: 'senha-do-seed-123' }

describe('semearAdmin', () => {
  let app: NestExpressApplication
  let prisma: PrismaService

  beforeAll(async () => {
    app = await criarApp()
    prisma = app.get(PrismaService)
  })
  afterAll(async () => {
    await app.close()
  })

  it('cria o ADMIN quando não há nenhum', async () => {
    expect(await semearAdmin(prisma, entrada)).toBe('criado')
    const usuario = await prisma.usuario.findFirstOrThrow()
    expect(usuario).toMatchObject({
      email: 'admin@exemplo.local',
      papel: 'ADMIN',
      ativo: true,
      nome: 'Administrador',
    })
    expect(usuario.senhaHash).toMatch(/^\$argon2id\$/)
  })

  it('rodar de novo não altera nada', async () => {
    await semearAdmin(prisma, entrada)
    const antes = await prisma.usuario.findFirstOrThrow()

    expect(await semearAdmin(prisma, { ...entrada, senha: 'outra-senha-diferente' })).toBe(
      'existente',
    )
    expect(await prisma.usuario.count()).toBe(1)
    const depois = await prisma.usuario.findFirstOrThrow()
    expect(depois).toEqual(antes)
  })

  it('não cria se já existe outro ADMIN ativo', async () => {
    await criarUsuario(app, { email: 'outro@exemplo.local', papel: 'ADMIN' })
    expect(await semearAdmin(prisma, entrada)).toBe('existente')
    expect(await prisma.usuario.count()).toBe(1)
  })

  it('não altera um usuário que já usa o e-mail', async () => {
    await criarUsuario(app, { email: 'admin@exemplo.local', papel: 'ATENDENTE' })
    expect(await semearAdmin(prisma, entrada)).toBe('existente')
    const usuario = await prisma.usuario.findFirstOrThrow()
    expect(usuario.papel).toBe('ATENDENTE')
  })

  it('senha curta falha sem tocar no banco', async () => {
    await expect(semearAdmin(prisma, { ...entrada, senha: 'curta' })).rejects.toThrow(
      /pelo menos 10 caracteres/,
    )
    expect(await prisma.usuario.count()).toBe(0)
  })

  it('variáveis faltando falham com mensagem clara', () => {
    expect(() => lerEntradaSeed({})).toThrow(/SEED_ADMIN_NOME, SEED_ADMIN_EMAIL, SEED_ADMIN_SENHA/)
    expect(
      lerEntradaSeed({ SEED_ADMIN_NOME: 'A', SEED_ADMIN_EMAIL: 'a@b.co', SEED_ADMIN_SENHA: 'x' }),
    ).toEqual({ nome: 'A', email: 'a@b.co', senha: 'x' })
  })
})
