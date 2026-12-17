import type { AddressInfo } from 'node:net'
import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { PrismaService } from '../src/prisma/prisma.service'
import {
  SENHA_PADRAO,
  bearer,
  criarApp,
  criarUsuario,
  entrar,
  extrairCookie,
  jwtDe,
} from './helpers'

describe('auth do realm equipe', () => {
  let app: NestExpressApplication
  const http = () => request(app.getHttpServer())

  beforeAll(async () => {
    app = await criarApp()
  })
  afterAll(async () => {
    await app.close()
  })

  it('login correto devolve token, usuário e cookie seguro', async () => {
    const { usuario } = await criarUsuario(app, { email: 'ana@exemplo.local', nome: 'Ana' })
    const res = await http()
      .post('/api/auth/login')
      .send({ email: 'ANA@exemplo.local', senha: SENHA_PADRAO })

    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      accessToken: expect.any(String) as string,
      usuario: { id: usuario.id, nome: 'Ana', email: 'ana@exemplo.local', papel: 'ADMIN' },
    })
    const cookie = (res.headers['set-cookie'] as unknown as string[]).find((c) =>
      c.startsWith('becas_rt='),
    )
    expect(cookie).toContain('HttpOnly')
    expect(cookie).toContain('SameSite=Strict')
    expect(cookie).toContain('Path=/api/auth')
    expect(cookie).toContain('Max-Age=')
    const atualizado = await app
      .get(PrismaService)
      .usuario.findUniqueOrThrow({ where: { id: usuario.id } })
    expect(atualizado.ultimoLoginEm).not.toBeNull()
  })

  it('senha errada e e-mail inexistente dão a mesma resposta', async () => {
    await criarUsuario(app, { email: 'ana@exemplo.local' })
    const errada = await http()
      .post('/api/auth/login')
      .send({ email: 'ana@exemplo.local', senha: 'outra-senha-errada' })
    const inexistente = await http()
      .post('/api/auth/login')
      .send({ email: 'ninguem@exemplo.local', senha: 'outra-senha-errada' })

    expect(errada.status).toBe(401)
    expect(errada.body).toMatchObject({ code: 'CREDENCIAIS_INVALIDAS' })
    expect(inexistente.status).toBe(401)
    expect(inexistente.body).toEqual(errada.body)
  })

  it('usuário inativo não entra', async () => {
    await criarUsuario(app, { email: 'inativo@exemplo.local', ativo: false })
    const res = await http()
      .post('/api/auth/login')
      .send({ email: 'inativo@exemplo.local', senha: SENHA_PADRAO })
    expect(res.status).toBe(401)
    expect(res.body).toMatchObject({ code: 'CREDENCIAIS_INVALIDAS' })
  })

  it('corpo de login inválido dá 400 com detalhes por campo', async () => {
    const res = await http().post('/api/auth/login').send({ email: 'x', senha: '' })
    expect(res.status).toBe(400)
    expect(res.body).toMatchObject({ code: 'VALIDACAO' })
    const detalhes = (res.body as { details: { path: string }[] }).details.map((d) => d.path)
    expect(detalhes).toEqual(expect.arrayContaining(['email', 'senha']))
  })

  it('GET /auth/me devolve o usuário do token', async () => {
    await criarUsuario(app, { email: 'ana@exemplo.local' })
    const sessao = await entrar(app, 'ana@exemplo.local')
    const res = await http().get('/api/auth/me').set('Authorization', bearer(sessao.accessToken))
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ email: 'ana@exemplo.local', papel: 'ADMIN' })
    expect(res.body).not.toHaveProperty('senhaHash')
  })

  it('refresh rotaciona o token e o antigo deixa de valer', async () => {
    await criarUsuario(app, { email: 'ana@exemplo.local' })
    const sessao = await entrar(app, 'ana@exemplo.local')

    const renovado = await http().post('/api/auth/refresh').set('Cookie', sessao.cookie)
    expect(renovado.status).toBe(200)
    expect(renovado.body).toMatchObject({ usuario: { email: 'ana@exemplo.local' } })
    const novoCookie = extrairCookie(renovado.headers['set-cookie'])
    expect(novoCookie).not.toBe(sessao.cookie)

    const antigo = await http().post('/api/auth/refresh').set('Cookie', sessao.cookie)
    expect(antigo.status).toBe(401)

    const novo = await http().post('/api/auth/refresh').set('Cookie', novoCookie)
    expect(novo.status).toBe(200)
  })

  it('refresh sem cookie dá 401', async () => {
    const res = await http().post('/api/auth/refresh')
    expect(res.status).toBe(401)
    expect(res.body).toMatchObject({ code: 'NAO_AUTENTICADO' })
  })

  it('reuso dentro da janela dá REFRESH_REPETIDO sem revogar a família', async () => {
    await criarUsuario(app, { email: 'ana@exemplo.local' })
    const sessao = await entrar(app, 'ana@exemplo.local')
    const renovado = await http().post('/api/auth/refresh').set('Cookie', sessao.cookie)
    const novoCookie = extrairCookie(renovado.headers['set-cookie'])

    const repetido = await http().post('/api/auth/refresh').set('Cookie', sessao.cookie)
    expect(repetido.status).toBe(401)
    expect(repetido.body).toMatchObject({ code: 'REFRESH_REPETIDO' })

    const aindaValido = await http().post('/api/auth/refresh').set('Cookie', novoCookie)
    expect(aindaValido.status).toBe(200)
  })

  it('reuso fora da janela revoga a família inteira', async () => {
    await criarUsuario(app, { email: 'ana@exemplo.local' })
    const sessao = await entrar(app, 'ana@exemplo.local')
    const renovado = await http().post('/api/auth/refresh').set('Cookie', sessao.cookie)
    const novoCookie = extrairCookie(renovado.headers['set-cookie'])

    // envelhece a rotação para fora da janela de 10 s
    await app.get(PrismaService).sessaoEquipe.updateMany({
      where: { rotacionadaEm: { not: null } },
      data: { rotacionadaEm: new Date(Date.now() - 60_000) },
    })

    const roubo = await http().post('/api/auth/refresh').set('Cookie', sessao.cookie)
    expect(roubo.status).toBe(401)
    expect(roubo.body).toMatchObject({ code: 'NAO_AUTENTICADO' })

    const familia = await http().post('/api/auth/refresh').set('Cookie', novoCookie)
    expect(familia.status).toBe(401)
  })

  it('refresh com Origin de outro host é recusado', async () => {
    await criarUsuario(app, { email: 'ana@exemplo.local' })
    const sessao = await entrar(app, 'ana@exemplo.local')
    const res = await http()
      .post('/api/auth/refresh')
      .set('Cookie', sessao.cookie)
      .set('Origin', 'https://malicioso.exemplo')
    expect(res.status).toBe(403)
    expect(res.body).toMatchObject({ code: 'SEM_PERMISSAO' })
  })

  it('login com Origin de outro host é recusado', async () => {
    await criarUsuario(app, { email: 'ana@exemplo.local' })
    const res = await http()
      .post('/api/auth/login')
      .set('Origin', 'https://malicioso.exemplo')
      .send({ email: 'ana@exemplo.local', senha: SENHA_PADRAO })
    expect(res.status).toBe(403)
    expect(res.body).toMatchObject({ code: 'SEM_PERMISSAO' })
  })

  it('Origin igual ao host da API passa no login, no refresh e no logout', async () => {
    await criarUsuario(app, { email: 'ana@exemplo.local' })
    const sessao = await entrar(app, 'ana@exemplo.local')
    await app.listen(0, '127.0.0.1')
    const endereco = app.getHttpServer().address() as AddressInfo
    const origem = `http://127.0.0.1:${endereco.port}`
    const direto = () => request(origem)
    const login = await direto()
      .post('/api/auth/login')
      .set('Origin', origem)
      .send({ email: 'ana@exemplo.local', senha: SENHA_PADRAO })
    expect(login.status).toBe(200)
    const refresh = await direto()
      .post('/api/auth/refresh')
      .set('Origin', origem)
      .set('Cookie', sessao.cookie)
    expect(refresh.status).toBe(200)
    const novoCookie = extrairCookie(refresh.headers['set-cookie'])
    const saida = await direto()
      .post('/api/auth/logout')
      .set('Origin', origem)
      .set('Cookie', novoCookie)
    expect(saida.status).toBe(204)
  })

  it('corpo grande demais responde 413 e não 500', async () => {
    const res = await http()
      .post('/api/auth/login')
      .send({ email: 'ana@exemplo.local', senha: 'x'.repeat(200_000) })
    expect(res.status).toBe(413)
    expect(res.body).toMatchObject({ statusCode: 413, code: 'VALIDACAO' })
  })

  it('formulário urlencoded não é interpretado', async () => {
    const res = await http()
      .post('/api/auth/login')
      .type('form')
      .send('email=ana@exemplo.local&senha=qualquer')
    expect(res.status).toBe(400)
  })

  it('logout revoga a sessão e limpa o cookie', async () => {
    await criarUsuario(app, { email: 'ana@exemplo.local' })
    const sessao = await entrar(app, 'ana@exemplo.local')

    const saida = await http().post('/api/auth/logout').set('Cookie', sessao.cookie)
    expect(saida.status).toBe(204)
    const limpo = (saida.headers['set-cookie'] as unknown as string[]).find((c) =>
      c.startsWith('becas_rt=;'),
    )
    expect(limpo).toContain('Path=/api/auth')

    const depois = await http().post('/api/auth/refresh').set('Cookie', sessao.cookie)
    expect(depois.status).toBe(401)
  })

  it('trocar a senha revoga as outras sessões e mantém a atual', async () => {
    await criarUsuario(app, { email: 'ana@exemplo.local' })
    const a = await entrar(app, 'ana@exemplo.local')
    const b = await entrar(app, 'ana@exemplo.local')

    const res = await http()
      .post('/api/auth/senha')
      .set('Authorization', bearer(a.accessToken))
      .send({ senhaAtual: SENHA_PADRAO, novaSenha: 'nova-senha-bem-longa' })
    expect(res.status).toBe(200)
    const cookieNovo = extrairCookie(res.headers['set-cookie'])

    expect((await http().post('/api/auth/refresh').set('Cookie', b.cookie)).status).toBe(401)
    expect((await http().post('/api/auth/refresh').set('Cookie', a.cookie)).status).toBe(401)
    expect((await http().post('/api/auth/refresh').set('Cookie', cookieNovo)).status).toBe(200)

    const antiga = await http()
      .post('/api/auth/login')
      .send({ email: 'ana@exemplo.local', senha: SENHA_PADRAO })
    expect(antiga.status).toBe(401)
    const nova = await http()
      .post('/api/auth/login')
      .send({ email: 'ana@exemplo.local', senha: 'nova-senha-bem-longa' })
    expect(nova.status).toBe(200)
  })

  it('trocar a senha com a senha atual errada dá 400 e não altera nada', async () => {
    await criarUsuario(app, { email: 'ana@exemplo.local' })
    const sessao = await entrar(app, 'ana@exemplo.local')
    const res = await http()
      .post('/api/auth/senha')
      .set('Authorization', bearer(sessao.accessToken))
      .send({ senhaAtual: 'errada-errada', novaSenha: 'nova-senha-bem-longa' })
    expect(res.status).toBe(400)
    expect(res.body).toMatchObject({
      code: 'VALIDACAO',
      details: [{ path: 'senhaAtual', message: 'Senha atual incorreta' }],
    })
    expect((await http().post('/api/auth/refresh').set('Cookie', sessao.cookie)).status).toBe(200)
  })

  it('access token expirado dá 401', async () => {
    const { usuario } = await criarUsuario(app)
    const expirado = await jwtDe(app).signAsync(
      {},
      { subject: usuario.id, audience: 'equipe', issuer: 'becas', expiresIn: -10 },
    )
    const res = await http().get('/api/auth/me').set('Authorization', bearer(expirado))
    expect(res.status).toBe(401)
  })

  it('access token com audience errada dá 401', async () => {
    const { usuario } = await criarUsuario(app)
    const errado = await jwtDe(app).signAsync(
      {},
      { subject: usuario.id, audience: 'cliente', issuer: 'becas', expiresIn: 60 },
    )
    const res = await http().get('/api/auth/me').set('Authorization', bearer(errado))
    expect(res.status).toBe(401)
    expect(res.body).toMatchObject({ code: 'NAO_AUTENTICADO' })
  })

  it('/auth/me sem token dá 401', async () => {
    const res = await http().get('/api/auth/me')
    expect(res.status).toBe(401)
  })
})
