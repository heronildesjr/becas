import { Reflector } from '@nestjs/core'
import { JwtService } from '@nestjs/jwt'
import { beforeEach, describe, expect, it } from 'vitest'
import type { PrismaService } from '../prisma/prisma.service'
import { Publico } from './decorators/publico.decorator'
import { EquipeAuthGuard } from './equipe-auth.guard'
import { contextoDe } from '../../test/guards-util'
import type { RequisicaoAutenticada } from './requisicao'

class RotasDeTeste {
  fechada(): void {}

  @Publico()
  aberta(): void {}
}

@Publico()
class ClassePublica {
  qualquer(): void {}
}

const ID = '0198a000-0000-7000-8000-000000000001'

describe('EquipeAuthGuard', () => {
  const jwt = new JwtService({ secret: 'segredo-de-teste-com-mais-de-32-caracteres' })
  let usuarioNoBanco: {
    id: string
    nome: string
    email: string
    papel: string
    ativo: boolean
  } | null
  let guard: EquipeAuthGuard

  const token = (extra: { audience?: string; issuer?: string; subject?: string } = {}) =>
    jwt.signAsync(
      {},
      {
        subject: extra.subject ?? ID,
        audience: extra.audience ?? 'equipe',
        issuer: extra.issuer ?? 'becas',
        expiresIn: 60,
      },
    )
  const requisicao = (authorization?: string): Partial<RequisicaoAutenticada> => ({
    headers: authorization ? { authorization } : {},
  })

  beforeEach(() => {
    usuarioNoBanco = {
      id: ID,
      nome: 'Ana',
      email: 'ana@exemplo.local',
      papel: 'ADMIN',
      ativo: true,
    }
    const prisma = { usuario: { findUnique: () => Promise.resolve(usuarioNoBanco) } }
    guard = new EquipeAuthGuard(new Reflector(), jwt, prisma as unknown as PrismaService)
  })

  it('rota sem @Publico() exige Bearer', async () => {
    await expect(
      guard.canActivate(contextoDe(RotasDeTeste, 'fechada', requisicao())),
    ).rejects.toMatchObject({ codigo: 'NAO_AUTENTICADO' })
  })

  it('aceita Bearer válido e preenche o usuário na requisição', async () => {
    const req = requisicao(`Bearer ${await token()}`)
    await expect(guard.canActivate(contextoDe(RotasDeTeste, 'fechada', req))).resolves.toBe(true)
    expect(req.usuario).toEqual({ id: ID, nome: 'Ana', email: 'ana@exemplo.local', papel: 'ADMIN' })
  })

  it('@Publico() no método ou na classe libera sem token', async () => {
    await expect(guard.canActivate(contextoDe(RotasDeTeste, 'aberta', requisicao()))).resolves.toBe(
      true,
    )
    await expect(
      guard.canActivate(contextoDe(ClassePublica, 'qualquer', requisicao())),
    ).resolves.toBe(true)
  })

  it('usuário desativado depois de emitido o token recebe 401', async () => {
    const autorizacao = `Bearer ${await token()}`
    if (usuarioNoBanco) usuarioNoBanco.ativo = false
    await expect(
      guard.canActivate(contextoDe(RotasDeTeste, 'fechada', requisicao(autorizacao))),
    ).rejects.toMatchObject({ codigo: 'NAO_AUTENTICADO' })
  })

  it('usuário removido do banco recebe 401', async () => {
    const autorizacao = `Bearer ${await token()}`
    usuarioNoBanco = null
    await expect(
      guard.canActivate(contextoDe(RotasDeTeste, 'fechada', requisicao(autorizacao))),
    ).rejects.toMatchObject({ codigo: 'NAO_AUTENTICADO' })
  })

  it('o papel vem do banco, não do token', async () => {
    const autorizacao = `Bearer ${await jwt.signAsync({ papel: 'ADMIN' }, { subject: ID, audience: 'equipe', issuer: 'becas', expiresIn: 60 })}`
    if (usuarioNoBanco) usuarioNoBanco.papel = 'ATENDENTE'
    const req = requisicao(autorizacao)
    await guard.canActivate(contextoDe(RotasDeTeste, 'fechada', req))
    expect(req.usuario?.papel).toBe('ATENDENTE')
  })

  it.each([
    ['audience errada', { audience: 'cliente' }],
    ['issuer errado', { issuer: 'outro' }],
  ])('rejeita token com %s', async (_nome, extra) => {
    const autorizacao = `Bearer ${await token(extra)}`
    await expect(
      guard.canActivate(contextoDe(RotasDeTeste, 'fechada', requisicao(autorizacao))),
    ).rejects.toMatchObject({ codigo: 'NAO_AUTENTICADO' })
  })

  it('rejeita token assinado com outro segredo e cabeçalho malformado', async () => {
    const estranho = await new JwtService({
      secret: 'outro-segredo-de-teste-com-mais-de-32-caracteres',
    }).signAsync({}, { subject: ID, audience: 'equipe', issuer: 'becas', expiresIn: 60 })
    for (const autorizacao of [`Bearer ${estranho}`, 'Bearer', 'Basic abc', 'lixo']) {
      await expect(
        guard.canActivate(contextoDe(RotasDeTeste, 'fechada', requisicao(autorizacao))),
      ).rejects.toMatchObject({ codigo: 'NAO_AUTENTICADO' })
    }
  })
})
