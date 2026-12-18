import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { PrismaService } from '../src/prisma/prisma.service'
import {
  criarGrade,
  criarKit,
  criarModelo,
  criarTipo,
  criarVariante,
  sessaoDe,
} from './catalogo-util'
import { criarApp } from './helpers'

interface ItemResposta {
  id: string
  ordem: number
  tipoPeca: { id: string; nome: string; condicaoMinLocacao: string }
  modelo: { id: string; nome: string } | null
  qtd: number
  obrigatorio: boolean
  regraCor: string
  corFixa: string | null
  condicaoMin: string | null
}
interface KitResposta {
  id: string
  nome: string
  descricao: string | null
  ativo: boolean
  itens: ItemResposta[]
}
interface ErroResposta {
  code: string
  message: string
  details?: { path: string; message: string }[]
}

describe('catálogo: kits', () => {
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

  const criar = (corpo: object) =>
    http().post('/api/catalogo/kits').set('Authorization', admin).send(corpo)
  const alterar = (id: string, corpo: object) =>
    http().patch(`/api/catalogo/kits/${id}`).set('Authorization', admin).send(corpo)
  const detalhes = (res: { body: unknown }) => (res.body as ErroResposta).details ?? []

  const item = (tipoPecaId: string, extra: object = {}) => ({
    tipoPecaId,
    modeloId: null,
    qtd: 1,
    obrigatorio: true,
    regraCor: 'FIXA',
    condicaoMin: null,
    ...extra,
  })

  async function base() {
    const grade = await criarGrade(app)
    const beca = await criarTipo(app, { gradeId: grade.id, nome: 'Beca' })
    const capelo = await criarTipo(app, { gradeId: grade.id, nome: 'Capelo' })
    const faixa = await criarTipo(app, {
      gradeId: grade.id,
      nome: 'Faixa',
      rastreio: 'QUANTIDADE',
      condicaoMinLocacao: 'SEMINOVA',
    })
    const mBeca = await criarModelo(app, { tipoPecaId: beca.id, nome: 'Cetim' })
    const mCapelo = await criarModelo(app, { tipoPecaId: capelo.id, nome: 'Clássico' })
    return { grade, beca, capelo, faixa, mBeca, mCapelo }
  }

  it('cria o kit e devolve os itens na ordem enviada', async () => {
    const { beca, capelo, faixa, mBeca } = await base()
    const res = await criar({
      nome: 'Beca  completa',
      descricao: '',
      itens: [
        item(capelo.id, { regraCor: 'POR_TURMA' }),
        item(beca.id, { modeloId: mBeca.id, qtd: 2 }),
        item(faixa.id, { obrigatorio: false }),
      ],
    })
    expect(res.status).toBe(201)
    const kit = res.body as KitResposta
    expect(kit.nome).toBe('Beca completa')
    expect(kit.descricao).toBeNull()
    expect(kit.itens.map((i) => [i.ordem, i.tipoPeca.nome, i.modelo?.nome ?? null, i.qtd])).toEqual(
      [
        [0, 'Capelo', null, 1],
        [1, 'Beca', 'Cetim', 2],
        [2, 'Faixa', null, 1],
      ],
    )
    expect(kit.itens[0]?.regraCor).toBe('POR_TURMA')
    expect(kit.itens[2]?.obrigatorio).toBe(false)
    expect(kit.itens[2]?.tipoPeca.condicaoMinLocacao).toBe('SEMINOVA')
  })

  describe('kit sem item obrigatório é rejeitado', () => {
    it('POST com todos os itens opcionais dá 400 com details em itens', async () => {
      const { beca, capelo } = await base()
      const res = await criar({
        nome: 'Só opcionais',
        descricao: null,
        itens: [item(beca.id, { obrigatorio: false }), item(capelo.id, { obrigatorio: false })],
      })
      expect(res.status).toBe(400)
      expect((res.body as ErroResposta).code).toBe('VALIDACAO')
      expect(detalhes(res)).toContainEqual({
        path: 'itens',
        message: 'O kit precisa de pelo menos um item obrigatório',
      })
      expect(await app.get(PrismaService).kit.count()).toBe(0)
    })

    it('PATCH que torna todos os itens opcionais dá 400 e o kit fica como estava', async () => {
      const { beca, capelo } = await base()
      const kit = await criarKit(app, {
        itens: [{ tipoPecaId: beca.id }, { tipoPecaId: capelo.id, obrigatorio: false }],
      })
      const res = await alterar(kit.id, {
        itens: [item(beca.id, { obrigatorio: false }), item(capelo.id, { obrigatorio: false })],
      })
      expect(res.status).toBe(400)
      expect(detalhes(res)[0]?.path).toBe('itens')
      const depois = await http().get(`/api/catalogo/kits/${kit.id}`).set('Authorization', admin)
      expect((depois.body as KitResposta).itens.map((i) => i.obrigatorio)).toEqual([true, false])
    })

    it('kit sem itens dá 400', async () => {
      const semItens = await criar({ nome: 'Vazio', descricao: null, itens: [] })
      expect(semItens.status).toBe(400)
      expect(detalhes(semItens)[0]?.path).toBe('itens')
      const kit = await criarKit(app, { itens: [{ tipoPecaId: (await base()).beca.id }] })
      const patch = await alterar(kit.id, { itens: [] })
      expect(patch.status).toBe(400)
    })
  })

  it('modelo de outro tipo dá 400 em itens.N.modeloId', async () => {
    const { beca, capelo, mCapelo } = await base()
    const res = await criar({
      nome: 'Kit',
      descricao: null,
      itens: [item(capelo.id), item(beca.id, { modeloId: mCapelo.id })],
    })
    expect(res.status).toBe(400)
    expect(detalhes(res)).toEqual([
      { path: 'itens.1.modeloId', message: 'O modelo não é deste tipo de peça' },
    ])
  })

  it('tipo ou modelo inexistente dá 400 no campo do item', async () => {
    const { beca } = await base()
    const inexistente = '0198a000-0000-7000-8000-000000000000'
    const tipo = await criar({ nome: 'A1', descricao: null, itens: [item(inexistente)] })
    expect(tipo.status).toBe(400)
    expect(detalhes(tipo)[0]?.path).toBe('itens.0.tipoPecaId')
    const modelo = await criar({
      nome: 'A2',
      descricao: null,
      itens: [item(beca.id, { modeloId: inexistente })],
    })
    expect(modelo.status).toBe(400)
    expect(detalhes(modelo)[0]?.path).toBe('itens.0.modeloId')
  })

  it('item repetido dá 400', async () => {
    const { beca } = await base()
    const res = await criar({ nome: 'Kit', descricao: null, itens: [item(beca.id), item(beca.id)] })
    expect(res.status).toBe(400)
    expect(detalhes(res)[0]).toMatchObject({ path: 'itens.1.modeloId' })
  })

  it('genérico + específico do mesmo tipo dá 400', async () => {
    const { beca, mBeca } = await base()
    const res = await criar({
      nome: 'Kit',
      descricao: null,
      itens: [item(beca.id), item(beca.id, { modeloId: mBeca.id })],
    })
    expect(res.status).toBe(400)
    expect(detalhes(res)[0]?.message).toBe('Este tipo de peça já tem um item com qualquer modelo')
  })

  it('quantidade 0 dá 400', async () => {
    const { beca } = await base()
    const res = await criar({ nome: 'Kit', descricao: null, itens: [item(beca.id, { qtd: 0 })] })
    expect(res.status).toBe(400)
    expect(detalhes(res)[0]?.path).toBe('itens.0.qtd')
  })

  it('condição mínima mais frouxa que a do tipo dá 400; igual ou mais exigente passa', async () => {
    const { faixa } = await base() // mínima do tipo: SEMINOVA
    const frouxa = await criar({
      nome: 'Frouxa',
      descricao: null,
      itens: [item(faixa.id, { condicaoMin: 'USADA' })],
    })
    expect(frouxa.status).toBe(400)
    expect(detalhes(frouxa)).toEqual([
      {
        path: 'itens.0.condicaoMin',
        message: 'Não pode ser menos exigente que a do tipo (Seminova)',
      },
    ])
    for (const [i, condicaoMin] of ['SEMINOVA', 'NOVA'].entries()) {
      const ok = await criar({
        nome: `Ok ${i}`,
        descricao: null,
        itens: [item(faixa.id, { condicaoMin })],
      })
      expect(ok.status).toBe(201)
    }
  })

  it('PATCH com itens substitui todos; PATCH só de nome preserva os itens', async () => {
    const { beca, capelo } = await base()
    const kit = await criarKit(app, {
      itens: [{ tipoPecaId: beca.id }, { tipoPecaId: capelo.id }],
    })
    const renomeado = await alterar(kit.id, { nome: 'Outro nome', descricao: 'Texto' })
    expect(renomeado.status).toBe(200)
    expect((renomeado.body as KitResposta).itens.map((i) => i.tipoPeca.nome)).toEqual([
      'Beca',
      'Capelo',
    ])
    expect(renomeado.body).toMatchObject({ nome: 'Outro nome', descricao: 'Texto' })

    const substituido = await alterar(kit.id, { itens: [item(capelo.id, { qtd: 3 })] })
    expect(substituido.status).toBe(200)
    const itens = (substituido.body as KitResposta).itens
    expect(itens.map((i) => [i.tipoPeca.nome, i.qtd])).toEqual([['Capelo', 3]])
    expect(await app.get(PrismaService).kitItem.count({ where: { kitId: kit.id } })).toBe(1)
  })

  it('ativar kit com tipo inativo dá 409; criar com tipo inativo também', async () => {
    const { beca, capelo } = await base()
    const kit = await criarKit(app, {
      ativo: false,
      itens: [{ tipoPecaId: beca.id }, { tipoPecaId: capelo.id }],
    })
    await app
      .get(PrismaService)
      .tipoPeca.update({ where: { id: capelo.id }, data: { ativo: false } })

    const ativar = await alterar(kit.id, { ativo: true })
    expect(ativar.status).toBe(409)
    expect(detalhes(ativar)[0]?.path).toBe('itens.1.tipoPecaId')
    expect(
      (await http().get(`/api/catalogo/kits/${kit.id}`).set('Authorization', admin)).body,
    ).toMatchObject({
      ativo: false,
    })

    const criarInativo = await criar({ nome: 'Novo', descricao: null, itens: [item(capelo.id)] })
    expect(criarInativo.status).toBe(409)
    // kit inativo pode ser gravado com tipo inativo
    const salvo = await alterar(kit.id, { nome: 'Renomeado', itens: [item(capelo.id)] })
    expect(salvo.status).toBe(200)
  })

  it('nome repetido pela chave dá 409 em nome', async () => {
    const { beca } = await base()
    await criarKit(app, { nome: 'Beca completa', itens: [{ tipoPecaId: beca.id }] })
    const res = await criar({
      nome: 'BECA COMPLETA',
      descricao: null,
      itens: [item(beca.id)],
    })
    expect(res.status).toBe(409)
    expect(detalhes(res)[0]?.path).toBe('nome')

    const outro = await criarKit(app, { nome: 'Outro', itens: [{ tipoPecaId: beca.id }] })
    const renomear = await alterar(outro.id, { nome: 'beca completa' })
    expect(renomear.status).toBe(409)
  })

  it('lista com itens, busca, filtro e ordenação; 404 por id', async () => {
    const { beca } = await base()
    await criarKit(app, { nome: 'Beca completa', itens: [{ tipoPecaId: beca.id }] })
    await criarKit(app, { nome: 'Beca premium', ativo: false, itens: [{ tipoPecaId: beca.id }] })
    const lista = async (qs: string) =>
      (await http().get(`/api/catalogo/kits${qs}`).set('Authorization', admin)).body as {
        data: KitResposta[]
      }
    expect((await lista('')).data.map((k) => k.nome)).toEqual(['Beca completa', 'Beca premium'])
    expect((await lista('')).data[0]?.itens).toHaveLength(1)
    expect((await lista('?order=desc')).data[0]?.nome).toBe('Beca premium')
    expect((await lista('?ativo=false')).data).toHaveLength(1)
    expect((await lista('?q=PREMIUM')).data).toHaveLength(1)
    expect((await http().get('/api/catalogo/kits?sort=x').set('Authorization', admin)).status).toBe(
      400,
    )
    const nada = await http()
      .get('/api/catalogo/kits/0198a000-0000-7000-8000-000000000000')
      .set('Authorization', admin)
    expect(nada.status).toBe(404)
  })

  describe('cor fixa do item (D-097)', () => {
    async function comVariantes() {
      const b = await base()
      const tamanhoId = b.grade.tamanhos[0]?.id ?? ''
      await criarVariante(app, { modeloId: b.mBeca.id, tamanhoId, cor: 'Preto' })
      const mCapeloLuxo = await criarModelo(app, { tipoPecaId: b.capelo.id, nome: 'Luxo' })
      await criarVariante(app, { modeloId: mCapeloLuxo.id, tamanhoId, cor: 'Branco' })
      await criarVariante(app, { modeloId: b.mCapelo.id, tamanhoId, cor: 'Preto' })
      return { ...b, mCapeloLuxo }
    }

    it('grava a cor e a chave normalizada; devolve a cor como escrita', async () => {
      const { beca } = await comVariantes()
      const res = await criar({
        nome: 'Kit com cor',
        descricao: null,
        itens: [item(beca.id, { corFixa: '  PRÉTO ' })],
      })
      // a chave tira acento, caixa e espaços: "PRÉTO" casa com a variante Preto
      expect(res.status).toBe(201)
      const kit = res.body as KitResposta
      expect(kit.itens[0]?.corFixa).toBe('PRÉTO')
      const gravado = await app.get(PrismaService).kitItem.findFirstOrThrow({
        where: { kitId: kit.id },
      })
      expect(gravado.corFixaChave).toBe('preto')
    })

    it('sem cor (ausente ou vazia) grava nulo e aceita qualquer cor', async () => {
      const { beca, capelo } = await comVariantes()
      const res = await criar({
        nome: 'Kit sem cor',
        descricao: null,
        itens: [item(beca.id), item(capelo.id, { corFixa: '  ' })],
      })
      expect(res.status).toBe(201)
      expect((res.body as KitResposta).itens.map((i) => i.corFixa)).toEqual([null, null])
    })

    it('cor fixa em item por turma dá 400 em itens.N.corFixa', async () => {
      const { beca, capelo } = await comVariantes()
      const res = await criar({
        nome: 'Kit errado',
        descricao: null,
        itens: [item(beca.id), item(capelo.id, { regraCor: 'POR_TURMA', corFixa: 'Preto' })],
      })
      expect(res.status).toBe(400)
      expect(detalhes(res)).toContainEqual({
        path: 'itens.1.corFixa',
        message: 'Cor fixa só vale para item de cor fixa',
      })
    })

    it('cor sem variante candidata dá 409 em itens.N.corFixa; o modelo do item restringe', async () => {
      const { beca, capelo, mCapelo } = await comVariantes()
      const semCor = await criar({
        nome: 'Kit verde',
        descricao: null,
        itens: [item(beca.id, { corFixa: 'Verde' })],
      })
      expect(semCor.status).toBe(409)
      expect(detalhes(semCor)).toEqual([
        { path: 'itens.0.corFixa', message: 'Nenhum modelo deste item tem a cor Verde' },
      ])

      // Branco existe no capelo Luxo, não no Clássico
      const doModelo = await criar({
        nome: 'Kit branco',
        descricao: null,
        itens: [item(beca.id), item(capelo.id, { modeloId: mCapelo.id, corFixa: 'Branco' })],
      })
      expect(doModelo.status).toBe(409)
      expect(detalhes(doModelo)[0]?.path).toBe('itens.1.corFixa')

      const qualquerModelo = await criar({
        nome: 'Kit branco',
        descricao: null,
        itens: [item(beca.id), item(capelo.id, { corFixa: 'branco' })],
      })
      expect(qualquerModelo.status).toBe(201)
    })

    it('PATCH só de nome preserva a cor; PATCH com itens substitui', async () => {
      const { beca } = await comVariantes()
      const kit = await criarKit(app, { itens: [{ tipoPecaId: beca.id, corFixa: 'Preto' }] })
      const nome = await alterar(kit.id, { nome: 'Renomeado' })
      expect(nome.status).toBe(200)
      expect((nome.body as KitResposta).itens[0]?.corFixa).toBe('Preto')
      const itens = await alterar(kit.id, { itens: [item(beca.id)] })
      expect(itens.status).toBe(200)
      expect((itens.body as KitResposta).itens[0]?.corFixa).toBeNull()
    })

    it('ativar kit com cor sem variante dá 409', async () => {
      const { beca } = await comVariantes()
      const kit = await criarKit(app, {
        ativo: false,
        itens: [{ tipoPecaId: beca.id, corFixa: 'Roxo' }],
      })
      const res = await alterar(kit.id, { ativo: true })
      expect(res.status).toBe(409)
      expect(detalhes(res)[0]?.path).toBe('itens.0.corFixa')
    })
  })
})
