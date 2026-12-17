import { Test } from '@nestjs/testing'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { JwtService } from '@nestjs/jwt'
import type { PapelEquipe } from '@becas/shared'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { SenhaService } from '../src/auth/senha.service'
import { OPCOES_APP, configurarApp } from '../src/configurar-app'
import { PrismaService } from '../src/prisma/prisma.service'

export const SENHA_PADRAO = 'senha-de-teste-123'

export async function criarApp(): Promise<NestExpressApplication> {
  const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile()
  const app = modulo.createNestApplication<NestExpressApplication>(OPCOES_APP)
  configurarApp(app, { TRUST_PROXY: 0 })
  await app.init()
  return app
}

export interface NovoUsuario {
  nome?: string
  email?: string
  senha?: string
  papel?: PapelEquipe
  ativo?: boolean
}

export async function criarUsuario(app: NestExpressApplication, dados: NovoUsuario = {}) {
  const senha = dados.senha ?? SENHA_PADRAO
  const usuario = await app.get(PrismaService).usuario.create({
    data: {
      nome: dados.nome ?? 'Pessoa de Teste',
      email: dados.email ?? 'pessoa@exemplo.local',
      papel: dados.papel ?? 'ADMIN',
      ativo: dados.ativo ?? true,
      senhaHash: await app.get(SenhaService).gerarHash(senha),
    },
  })
  return { usuario, senha }
}

export interface SessaoDeTeste {
  accessToken: string
  cookie: string
  usuarioId: string
}

/** Faz login pela API e devolve o token de acesso e o cookie de refresh. */
export async function entrar(
  app: NestExpressApplication,
  email: string,
  senha: string = SENHA_PADRAO,
): Promise<SessaoDeTeste> {
  const res = await request(app.getHttpServer()).post('/api/auth/login').send({ email, senha })
  if (res.status !== 200) throw new Error(`login falhou nos testes: ${res.status}`)
  const corpo = res.body as { accessToken: string; usuario: { id: string } }
  return {
    accessToken: corpo.accessToken,
    cookie: extrairCookie(res.headers['set-cookie']),
    usuarioId: corpo.usuario.id,
  }
}

/** Devolve "becas_rt=valor" a partir do cabeçalho Set-Cookie. */
export function extrairCookie(setCookie: string[] | string | undefined): string {
  const lista = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : []
  const linha = lista.find((c) => c.startsWith('becas_rt='))
  if (!linha) throw new Error('cookie becas_rt ausente')
  return linha.split(';')[0] ?? ''
}

export const bearer = (token: string): string => `Bearer ${token}`

export const jwtDe = (app: NestExpressApplication): JwtService => app.get(JwtService)
