import type { NestExpressApplication } from '@nestjs/platform-express'
import type { PapelEquipe } from '@becas/shared'
import { randomUUID } from 'node:crypto'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { PrismaService } from '../src/prisma/prisma.service'
import { UsuariosService } from '../src/usuarios/usuarios.service'
import { SENHA_PADRAO, bearer, criarApp, criarUsuario, entrar } from './helpers'

interface UsuarioResposta {
  id: string
  nome: string
  email: string
  papel: PapelEquipe
  ativo: boolean
}

describe('usuários', () => {
  let app: NestExpressApplication
  const http = () => request(app.getHttpServer())

  beforeAll(async () => {
    app = await criarApp()
  })
  afterAll(async () => {
    await app.close()
  })

  async function admin(email = 'admin@exemplo.local') {
    const { usuario } = await criarUsuario(app, { email, nome: 'Admin', papel: 'ADMIN' })
    const sessao = await entrar(app, email)
    return { usuario, auth: bearer(sessao.accessToken), sessao }
  }

  it('exige token em todas as rotas', async () => {
    const id = '0198a000-0000-7000-8000-000000000000'
    expect((await http().get('/api/usuarios')).status).toBe(401)
    expect((await http().post('/api/usuarios').send({})).status).toBe(401)
    expect((await http().patch(`/api/usuarios/${id}`).send({})).status).toBe(401)
    expect((await http().post(`/api/usuarios/${id}/senha`).send({})).status).toBe(401)
  })

  it.each<PapelEquipe>(['ALMOXARIFE', 'ATENDENTE'])(
    'nega todas as rotas ao papel %s com 403',
    async (papel) => {
      const email = `${papel.toLowerCase()}@exemplo.local`
      const { usuario } = await criarUsuario(app, { email, papel })
      const auth = bearer((await entrar(app, email)).accessToken)

      const respostas = [
        await http().get('/api/usuarios').set('Authorization', auth),
        await http().post('/api/usuarios').set('Authorization', auth).send({}),
        await http().patch(`/api/usuarios/${usuario.id}`).set('Authorization', auth).send({}),
        await http()
          .post(`/api/usuarios/${usuario.id}/senha`)
          .set('Authorization', auth)
          .send({ novaSenha: 'uma-senha-bem-longa' }),
      ]
      for (const res of respostas) {
        expect(res.status).toBe(403)
        expect(res.body).toMatchObject({ code: 'SEM_PERMISSAO' })
      }
    },
  )

  it('cria usuário e nunca devolve senhaHash', async () => {
    const { auth } = await admin()
    const res = await http().post('/api/usuarios').set('Authorization', auth).send({
      nome: 'Bia',
      email: 'BIA@exemplo.local',
      papel: 'ATENDENTE',
      senha: 'senha-inicial-123',
    })
    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({
      nome: 'Bia',
      email: 'bia@exemplo.local',
      papel: 'ATENDENTE',
      ativo: true,
      ultimoLoginEm: null,
    })
    expect(JSON.stringify(res.body)).not.toMatch(/senha/i)

    const entrou = await http()
      .post('/api/auth/login')
      .send({ email: 'bia@exemplo.local', senha: 'senha-inicial-123' })
    expect(entrou.status).toBe(200)
  })

  it('e-mail duplicado dá 409 CONFLITO', async () => {
    const { auth } = await admin()
    const res = await http().post('/api/usuarios').set('Authorization', auth).send({
      nome: 'Outro',
      email: 'ADMIN@exemplo.local',
      papel: 'ATENDENTE',
      senha: 'senha-inicial-123',
    })
    expect(res.status).toBe(409)
    expect(res.body).toMatchObject({ code: 'CONFLITO' })
  })

  it('corpo inválido dá 400 com detalhes', async () => {
    const { auth } = await admin()
    const res = await http()
      .post('/api/usuarios')
      .set('Authorization', auth)
      .send({ nome: '', email: 'x', papel: 'Z', senha: 'curta' })
    expect(res.status).toBe(400)
    const caminhos = (res.body as { details: { path: string }[] }).details.map((d) => d.path)
    expect(caminhos).toEqual(expect.arrayContaining(['nome', 'email', 'papel', 'senha']))
  })

  it('identificador malformado dá 400', async () => {
    const { auth } = await admin()
    const res = await http().patch('/api/usuarios/nao-e-uuid').set('Authorization', auth).send({})
    expect(res.status).toBe(400)
  })

  it('atualiza nome e papel de outro usuário', async () => {
    const { auth } = await admin()
    const { usuario } = await criarUsuario(app, { email: 'bia@exemplo.local', papel: 'ATENDENTE' })
    const res = await http()
      .patch(`/api/usuarios/${usuario.id}`)
      .set('Authorization', auth)
      .send({ nome: 'Beatriz', papel: 'ALMOXARIFE' })
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ nome: 'Beatriz', papel: 'ALMOXARIFE' })
  })

  it('usuário inexistente dá 404', async () => {
    const { auth } = await admin()
    const res = await http()
      .patch('/api/usuarios/0198a000-0000-7000-8000-000000000000')
      .set('Authorization', auth)
      .send({ nome: 'Fulano' })
    expect(res.status).toBe(404)
    expect(res.body).toMatchObject({ code: 'NAO_ENCONTRADO' })
  })

  it('ninguém desativa nem rebaixa a si mesmo', async () => {
    const { usuario, auth } = await admin()
    await criarUsuario(app, { email: 'outro-admin@exemplo.local', papel: 'ADMIN' })

    const desativar = await http()
      .patch(`/api/usuarios/${usuario.id}`)
      .set('Authorization', auth)
      .send({ ativo: false })
    expect(desativar.status).toBe(409)

    const rebaixar = await http()
      .patch(`/api/usuarios/${usuario.id}`)
      .set('Authorization', auth)
      .send({ papel: 'ATENDENTE' })
    expect(rebaixar.status).toBe(409)
  })

  it('não remove o último administrador ativo', async () => {
    // por HTTP o chamador ADMIN sempre conta como ativo; a regra é exercida pelo service
    // com um chamador que não é o alvo e não está no banco (cenário de corrida)
    const { usuario: unico } = await criarUsuario(app, { email: 'unico@exemplo.local' })
    const chamador = {
      id: randomUUID(),
      nome: 'Fantasma',
      email: 'f@exemplo.local',
      papel: 'ADMIN' as const,
    }
    const service = app.get(UsuariosService)

    await expect(service.atualizar(unico.id, { ativo: false }, chamador)).rejects.toMatchObject({
      codigo: 'CONFLITO',
    })
    await expect(
      service.atualizar(unico.id, { papel: 'ATENDENTE' }, chamador),
    ).rejects.toMatchObject({ codigo: 'CONFLITO' })
    const intacto = await app
      .get(PrismaService)
      .usuario.findUniqueOrThrow({ where: { id: unico.id } })
    expect(intacto).toMatchObject({ ativo: true, papel: 'ADMIN' })
  })

  it('dois administradores não se desativam ao mesmo tempo', async () => {
    const a = await criarUsuario(app, { email: 'a@exemplo.local' })
    const b = await criarUsuario(app, { email: 'b@exemplo.local' })
    const authA = bearer((await entrar(app, 'a@exemplo.local')).accessToken)
    const authB = bearer((await entrar(app, 'b@exemplo.local')).accessToken)

    const respostas = await Promise.all([
      http()
        .patch(`/api/usuarios/${b.usuario.id}`)
        .set('Authorization', authA)
        .send({ ativo: false }),
      http()
        .patch(`/api/usuarios/${a.usuario.id}`)
        .set('Authorization', authB)
        .send({ ativo: false }),
    ])
    const ativos = await app
      .get(PrismaService)
      .usuario.count({ where: { papel: 'ADMIN', ativo: true } })
    expect(ativos).toBeGreaterThanOrEqual(1)
    // o perdedor leva 409 (corrida na transação) ou 401 (o outro já o desativou antes do guard)
    const status = respostas.map((r) => r.status).sort()
    expect(status[0]).toBe(200)
    expect([401, 409]).toContain(status[1])
  })

  it('no service, dois administradores que se desativam em paralelo: um sucesso e um CONFLITO', async () => {
    // sem passar pelo guard: a corrida é decidida só pela transação serializável
    const a = await criarUsuario(app, { email: 'pa@exemplo.local' })
    const b = await criarUsuario(app, { email: 'pb@exemplo.local' })
    const comoChamador = (u: { id: string; nome: string; email: string }) => ({
      id: u.id,
      nome: u.nome,
      email: u.email,
      papel: 'ADMIN' as const,
    })
    const service = app.get(UsuariosService)

    const resultados = await Promise.allSettled([
      service.atualizar(b.usuario.id, { ativo: false }, comoChamador(a.usuario)),
      service.atualizar(a.usuario.id, { ativo: false }, comoChamador(b.usuario)),
    ])

    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    const falhas = resultados.filter((r): r is PromiseRejectedResult => r.status === 'rejected')
    expect(falhas).toHaveLength(1)
    expect(falhas[0]?.reason).toMatchObject({ codigo: 'CONFLITO' })
    const ativos = await app
      .get(PrismaService)
      .usuario.count({ where: { papel: 'ADMIN', ativo: true } })
    expect(ativos).toBe(1)
  })

  it('redefinir a própria senha por esta rota dá 409 apontando para /auth/senha', async () => {
    const { auth, usuario } = await admin()
    const res = await http()
      .post(`/api/usuarios/${usuario.id}/senha`)
      .set('Authorization', auth)
      .send({ novaSenha: 'outra-senha-bem-longa' })
    expect(res.status).toBe(409)
    expect(res.body).toMatchObject({ code: 'CONFLITO' })
    expect((res.body as { message: string }).message).toContain('/auth/senha')
  })

  it('redefinir senha revoga as sessões do usuário', async () => {
    const { auth } = await admin()
    const { usuario } = await criarUsuario(app, { email: 'bia@exemplo.local', papel: 'ATENDENTE' })
    const sessaoBia = await entrar(app, 'bia@exemplo.local')

    const res = await http()
      .post(`/api/usuarios/${usuario.id}/senha`)
      .set('Authorization', auth)
      .send({ novaSenha: 'redefinida-pelo-admin' })
    expect(res.status).toBe(204)

    expect((await http().post('/api/auth/refresh').set('Cookie', sessaoBia.cookie)).status).toBe(
      401,
    )
    const login = await http()
      .post('/api/auth/login')
      .send({ email: 'bia@exemplo.local', senha: 'redefinida-pelo-admin' })
    expect(login.status).toBe(200)
    const antiga = await http()
      .post('/api/auth/login')
      .send({ email: 'bia@exemplo.local', senha: SENHA_PADRAO })
    expect(antiga.status).toBe(401)
  })

  it('desativar revoga as sessões e o token deixa de valer na hora', async () => {
    const { auth } = await admin()
    const { usuario } = await criarUsuario(app, { email: 'bia@exemplo.local', papel: 'ATENDENTE' })
    const sessaoBia = await entrar(app, 'bia@exemplo.local')

    const res = await http()
      .patch(`/api/usuarios/${usuario.id}`)
      .set('Authorization', auth)
      .send({ ativo: false })
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ ativo: false })

    const me = await http().get('/api/auth/me').set('Authorization', bearer(sessaoBia.accessToken))
    expect(me.status).toBe(401)
    expect((await http().post('/api/auth/refresh').set('Cookie', sessaoBia.cookie)).status).toBe(
      401,
    )
  })

  describe('listagem', () => {
    async function popular() {
      const dados: { nome: string; email: string; papel: PapelEquipe; ativo?: boolean }[] = [
        { nome: 'Ana Souza', email: 'ana@exemplo.local', papel: 'ATENDENTE' },
        { nome: 'Bruno Lima', email: 'bruno@exemplo.local', papel: 'ALMOXARIFE' },
        { nome: 'Carla Dias', email: 'carla@exemplo.local', papel: 'ATENDENTE', ativo: false },
        { nome: 'Daniel Rocha', email: 'daniel@exemplo.local', papel: 'ALMOXARIFE' },
      ]
      for (const d of dados) await criarUsuario(app, d)
    }

    it('pagina e informa o total', async () => {
      const { auth } = await admin()
      await popular()
      const res = await http().get('/api/usuarios?pageSize=2&page=2').set('Authorization', auth)
      expect(res.status).toBe(200)
      const corpo = res.body as { data: UsuarioResposta[]; meta: Record<string, number> }
      expect(corpo.meta).toEqual({ page: 2, pageSize: 2, total: 5, totalPages: 3 })
      expect(corpo.data.map((u) => u.nome)).toEqual(['Bruno Lima', 'Carla Dias'])
      expect(JSON.stringify(corpo)).not.toMatch(/senha/i)
    })

    it('busca por nome ou e-mail sem diferenciar maiúsculas', async () => {
      const { auth } = await admin()
      await popular()
      const porNome = await http().get('/api/usuarios?q=SOUZA').set('Authorization', auth)
      expect((porNome.body as { data: UsuarioResposta[] }).data.map((u) => u.email)).toEqual([
        'ana@exemplo.local',
      ])
      const porEmail = await http().get('/api/usuarios?q=bruno@').set('Authorization', auth)
      expect((porEmail.body as { data: UsuarioResposta[] }).data).toHaveLength(1)
    })

    it('filtra por papel e situação', async () => {
      const { auth } = await admin()
      await popular()
      const papel = await http().get('/api/usuarios?papel=ALMOXARIFE').set('Authorization', auth)
      expect((papel.body as { data: UsuarioResposta[] }).data).toHaveLength(2)
      const inativos = await http().get('/api/usuarios?ativo=false').set('Authorization', auth)
      expect((inativos.body as { data: UsuarioResposta[] }).data.map((u) => u.nome)).toEqual([
        'Carla Dias',
      ])
    })

    it('ordena por e-mail em ordem decrescente', async () => {
      const { auth } = await admin()
      await popular()
      const res = await http()
        .get('/api/usuarios?sort=email&order=desc&pageSize=2')
        .set('Authorization', auth)
      expect((res.body as { data: UsuarioResposta[] }).data.map((u) => u.email)).toEqual([
        'daniel@exemplo.local',
        'carla@exemplo.local',
      ])
    })

    it('parâmetro de ordenação inválido dá 400', async () => {
      const { auth } = await admin()
      const res = await http().get('/api/usuarios?sort=senhaHash').set('Authorization', auth)
      expect(res.status).toBe(400)
    })
  })
})
