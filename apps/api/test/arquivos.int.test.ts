import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { MAX_BYTES_FOTO, type FotoEnviada } from '@becas/shared'
import { sessaoDe } from './almoxarifado-util'
import { criarApp } from './helpers'
import { assinarUrl } from '../src/arquivos/assinatura'
import { PrismaService } from '../src/prisma/prisma.service'
import { ConfigService } from '@nestjs/config'

// PNG mínimo de 1 x 1 pixel
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
)
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(60, 1)])

interface ErroResposta {
  code: string
  message: string
  details?: { path: string; message: string }[]
}

describe('arquivos: fotos no armazenamento', () => {
  let app: NestExpressApplication
  let admin: string
  const http = () => request(app.getHttpServer())

  beforeAll(async () => {
    app = await criarApp()
  })
  afterAll(async () => {
    await app.close()
  })
  beforeEach(async () => {
    admin = await sessaoDe(app, 'ADMIN')
  })

  const enviar = (corpo: Buffer, tipo: string, token = admin) =>
    http()
      .post('/api/arquivos/fotos')
      .set('Authorization', token)
      .set('Content-Type', tipo)
      .send(corpo)

  it('envia uma foto, registra e lê pela URL assinada', async () => {
    const res = await enviar(PNG, 'image/png')
    expect(res.status).toBe(201)
    const foto = res.body as FotoEnviada
    expect(foto).toMatchObject({ tipoMime: 'image/png', tamanhoBytes: PNG.length })
    expect(foto.url).toMatch(
      new RegExp(`^/api/arquivos/${foto.id}/conteudo\\?exp=\\d+&sig=[0-9a-f]{64}$`),
    )

    const registro = await app
      .get(PrismaService)
      .arquivo.findUniqueOrThrow({ where: { id: foto.id } })
    expect(registro.chave).toMatch(/^movimentos\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.png$/)
    expect(registro.sha256).toMatch(/^[0-9a-f]{64}$/)

    // leitura sem token: vale a assinatura
    const leitura = await http().get(foto.url)
    expect(leitura.status).toBe(200)
    expect(leitura.headers['content-type']).toBe('image/png')
    expect(leitura.headers['x-content-type-options']).toBe('nosniff')
    expect(leitura.headers['cache-control']).toBe('private, max-age=600')
    expect(leitura.headers['content-disposition']).toContain('inline')
    expect((leitura.body as Buffer).equals(PNG)).toBe(true)
  })

  it('aceita JPEG e recusa um tipo declarado que os bytes desmentem', async () => {
    expect((await enviar(JPEG, 'image/jpeg')).status).toBe(201)
    const mentira = await enviar(Buffer.from('%PDF-1.7 conteúdo'), 'image/png')
    expect(mentira.status).toBe(400)
    expect(mentira.body).toMatchObject({
      code: 'VALIDACAO',
      details: [{ path: 'arquivo', message: 'O arquivo não é uma imagem JPEG, PNG ou WebP.' }],
    })
    // imagem válida, mas de outro tipo que o declarado, também é recusada
    expect((await enviar(JPEG, 'image/png')).status).toBe(400)
  })

  it('recusa corpo vazio, tipo não aceito e corpo acima de 2 MB', async () => {
    expect((await enviar(Buffer.alloc(0), 'image/png')).status).toBe(400)

    const texto = await http()
      .post('/api/arquivos/fotos')
      .set('Authorization', admin)
      .set('Content-Type', 'text/plain')
      .send('oi')
    expect(texto.status).toBe(415)
    expect((texto.body as ErroResposta).code).toBe('VALIDACAO')

    const grande = await enviar(Buffer.alloc(MAX_BYTES_FOTO + 1024, 1), 'image/jpeg')
    expect(grande.status).toBe(413)
    expect((grande.body as ErroResposta).code).toBe('VALIDACAO')
  })

  it('permissões: almoxarife envia, atendente não (403 antes de olhar o corpo), sem token é 401', async () => {
    const almoxarife = await sessaoDe(app, 'ALMOXARIFE')
    const atendente = await sessaoDe(app, 'ATENDENTE')
    expect((await enviar(PNG, 'image/png', almoxarife)).status).toBe(201)
    expect((await enviar(PNG, 'image/png', atendente)).status).toBe(403)
    expect((await enviar(Buffer.alloc(0), 'image/png', atendente)).status).toBe(403)
    expect(
      (await http().post('/api/arquivos/fotos').set('Content-Type', 'image/png').send(PNG)).status,
    ).toBe(401)
  })

  it('leitura: assinatura adulterada, vencida, de outro id, malformada ou sem parâmetros dão 404', async () => {
    const foto = (await enviar(PNG, 'image/png')).body as FotoEnviada
    const [caminho = '', consulta = ''] = foto.url.split('?')
    const parametros = new URLSearchParams(consulta)
    const exp = parametros.get('exp') ?? ''
    const sig = parametros.get('sig') ?? ''

    const adulterada = `${sig.slice(0, -1)}${sig.endsWith('0') ? '1' : '0'}`
    expect((await http().get(`${caminho}?exp=${exp}&sig=${adulterada}`)).status).toBe(404)
    expect((await http().get(`${caminho}?exp=${Number(exp) + 60}&sig=${sig}`)).status).toBe(404)

    const segredo = app
      .get(ConfigService<{ ARQUIVOS_URL_SECRET: string }, true>)
      .get('ARQUIVOS_URL_SECRET', {
        infer: true,
      })
    const vencida = assinarUrl(foto.id, segredo, Date.now() - 16 * 60 * 1000)
    expect((await http().get(vencida)).status).toBe(404)

    const outroId = assinarUrl('019a0000-0000-7000-8000-000000000000', segredo)
    expect((await http().get(outroId)).status).toBe(404)

    // query ausente ou malformada vale como assinatura ruim: 404
    expect((await http().get(caminho)).status).toBe(404)
    expect((await http().get(`${caminho}?exp=${exp}`)).status).toBe(404)
    expect((await http().get(`${caminho}?sig=${sig}`)).status).toBe(404)
    expect((await http().get(`${caminho}?exp=${exp}&sig=${sig.toUpperCase()}`)).status).toBe(404)
    expect((await http().get(`${caminho}?exp=${exp}&sig=${sig.slice(0, 63)}`)).status).toBe(404)
    expect((await http().get(`${caminho}?exp=1.5&sig=${sig}`)).status).toBe(404)
    expect((await http().get(`${caminho}?exp=abc&sig=${sig}`)).status).toBe(404)
    expect((await http().get(`${caminho}?exp=${exp}&exp=${exp}&sig=${sig}`)).status).toBe(404)
    expect(
      (await http().get(`/api/arquivos/nao-e-uuid/conteudo?exp=${exp}&sig=${sig}`)).status,
    ).toBe(400)
  })
})
