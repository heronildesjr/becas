import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  conferirConsistencia,
  criarCenario,
  criarLocal,
  darEntrada,
  mover,
  sessaoDe,
} from './almoxarifado-util'
import { criarApp } from './helpers'

interface LocalResposta {
  id: string
  paiId: string | null
  nome: string
  tipo: string
  ativo: boolean
  ativoEfetivo: boolean
  caminho: string[]
  nivel: number
  unidades: number
  pecas: number
}
interface ErroResposta {
  code: string
  details?: { path: string; message: string }[]
}

describe('almoxarifado: locais', () => {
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
  afterEach(async () => {
    await conferirConsistencia(app)
  })

  const criar = (corpo: object, token = admin) =>
    http().post('/api/almoxarifado/locais').set('Authorization', token).send(corpo)
  const alterar = (id: string, corpo: object, token = admin) =>
    http().patch(`/api/almoxarifado/locais/${id}`).set('Authorization', token).send(corpo)
  const listar = async (query = '') =>
    (
      (await http().get(`/api/almoxarifado/locais${query}`).set('Authorization', admin)).body as {
        data: LocalResposta[]
      }
    ).data
  const detalhes = (corpo: unknown) => (corpo as ErroResposta).details

  it('cria a árvore e devolve caminho e nível, em ordem de árvore', async () => {
    const sala = (await criar({ paiId: null, nome: 'Sala do acervo', tipo: 'SALA' }))
      .body as LocalResposta
    expect(sala).toMatchObject({ caminho: ['Sala do acervo'], nivel: 1, ativoEfetivo: true })
    const araraB = await criar({ paiId: sala.id, nome: 'Arara B', tipo: 'ARARA' })
    expect(araraB.status).toBe(201)
    await criar({ paiId: sala.id, nome: 'Arara A', tipo: 'ARARA' })
    await criar({ paiId: null, nome: 'Lavanderia', tipo: 'SALA' })

    const arvore = await listar()
    expect(arvore.map((l) => l.caminho.join(' > '))).toEqual([
      'Lavanderia',
      'Sala do acervo',
      'Sala do acervo > Arara A',
      'Sala do acervo > Arara B',
    ])
    expect(arvore.find((l) => l.nome === 'Arara A')?.nivel).toBe(2)
  })

  it('nome repetido entre irmãos e entre raízes é 409; em outro pai é aceito', async () => {
    const a = await criarLocal(app, { nome: 'Sala A' })
    const b = await criarLocal(app, { nome: 'Sala B' })
    await criarLocal(app, { nome: 'Arara', paiId: a.id, tipo: 'ARARA' })

    const irmao = await criar({ paiId: a.id, nome: ' ARARA ', tipo: 'ARARA' })
    expect(irmao.status).toBe(409)
    expect(detalhes(irmao.body)?.[0]?.path).toBe('nome')

    const raiz = await criar({ paiId: null, nome: 'sala a', tipo: 'SALA' })
    expect(raiz.status).toBe(409)
    expect(detalhes(raiz.body)?.[0]?.path).toBe('nome')

    const outroPai = await criar({ paiId: b.id, nome: 'Arara', tipo: 'ARARA' })
    expect(outroPai.status).toBe(201)
  })

  it('duas criações paralelas de uma raiz com o mesmo nome: uma só passa', async () => {
    const respostas = await Promise.all(
      ['Cofre', 'cofre', 'COFRE'].map((nome) => criar({ paiId: null, nome, tipo: 'SALA' })),
    )
    expect(respostas.filter((r) => r.status === 201)).toHaveLength(1)
    expect(respostas.filter((r) => r.status === 409)).toHaveLength(2)
    expect(await listar()).toHaveLength(1)
  })

  it('pai que não existe é 400 em paiId; pai inativo é 409 em paiId', async () => {
    const inexistente = await criar({
      paiId: '019a0000-0000-7000-8000-000000000000',
      nome: 'X',
      tipo: 'CAIXA',
    })
    expect(inexistente.status).toBe(400)
    expect(detalhes(inexistente.body)?.[0]?.path).toBe('paiId')

    const inativo = await criarLocal(app, { nome: 'Caixa antiga', ativo: false })
    const res = await criar({ paiId: inativo.id, nome: 'Dentro', tipo: 'CAIXA' })
    expect(res.status).toBe(409)
    expect(detalhes(res.body)?.[0]?.path).toBe('paiId')
  })

  it('limita a árvore a 5 níveis, na criação e na mudança de pai', async () => {
    let paiId: string | null = null
    const ids: string[] = []
    for (let i = 1; i <= 5; i += 1) {
      const res = await criar({ paiId, nome: `Nível ${i}`, tipo: 'OUTRO' })
      expect(res.status).toBe(201)
      paiId = (res.body as LocalResposta).id
      ids.push(paiId)
    }
    const sexto = await criar({ paiId, nome: 'Nível 6', tipo: 'OUTRO' })
    expect(sexto.status).toBe(409)
    expect(detalhes(sexto.body)?.[0]?.path).toBe('paiId')

    // um ramo de 2 níveis não cabe embaixo do nível 4 (4 + 2 = 6) mas cabe embaixo do 3
    const raiz = await criarLocal(app, { nome: 'Outra raiz' })
    await criarLocal(app, { nome: 'Filha', paiId: raiz.id })
    const nivel4 = ids[3] as string
    const nivel3 = ids[2] as string
    expect((await alterar(raiz.id, { paiId: nivel4 })).status).toBe(409)
    expect((await alterar(raiz.id, { paiId: nivel3 })).status).toBe(200)
  })

  it('não move um local para dentro de si mesmo nem do próprio ramo', async () => {
    const a = await criarLocal(app, { nome: 'A' })
    const b = await criarLocal(app, { nome: 'B', paiId: a.id })
    const c = await criarLocal(app, { nome: 'C', paiId: b.id })

    const proprio = await alterar(a.id, { paiId: a.id })
    expect(proprio.status).toBe(409)
    expect(detalhes(proprio.body)?.[0]?.path).toBe('paiId')
    const noRamo = await alterar(a.id, { paiId: c.id })
    expect(noRamo.status).toBe(409)
    expect(detalhes(noRamo.body)?.[0]?.path).toBe('paiId')

    const paraRaiz = await alterar(c.id, { paiId: null })
    expect(paraRaiz.status).toBe(200)
    expect(paraRaiz.body).toMatchObject({ paiId: null, caminho: ['C'], nivel: 1 })
  })

  it('renomeia, troca o tipo e confere o nome entre os irmãos do novo pai', async () => {
    const a = await criarLocal(app, { nome: 'A' })
    const b = await criarLocal(app, { nome: 'B' })
    await criarLocal(app, { nome: 'Item', paiId: a.id })
    const solto = await criarLocal(app, { nome: 'item', paiId: b.id })

    const mover = await alterar(solto.id, { paiId: a.id })
    expect(mover.status).toBe(409)
    expect(detalhes(mover.body)?.[0]?.path).toBe('nome')

    const renomear = await alterar(solto.id, { nome: 'Outro', tipo: 'CAIXA' })
    expect(renomear.status).toBe(200)
    expect(renomear.body).toMatchObject({ nome: 'Outro', tipo: 'CAIXA' })
    expect((await alterar(solto.id, { paiId: a.id })).status).toBe(200)
  })

  it('ativo sem cascata: o filho continua ativo, mas não é ativo efetivo', async () => {
    const sala = await criarLocal(app, { nome: 'Sala' })
    const arara = await criarLocal(app, { nome: 'Arara', paiId: sala.id, tipo: 'ARARA' })

    const desativar = await alterar(sala.id, { ativo: false })
    expect(desativar.status).toBe(200)
    expect(desativar.body).toMatchObject({ ativo: false, ativoEfetivo: false })

    const arvore = await listar()
    expect(arvore.find((l) => l.id === arara.id)).toMatchObject({
      ativo: true,
      ativoEfetivo: false,
    })
    expect(await listar('?ativo=true')).toHaveLength(0)
    expect(await listar('?ativo=false')).toHaveLength(2)

    // não cria dentro de ramo inativo
    expect((await criar({ paiId: arara.id, nome: 'Caixa', tipo: 'CAIXA' })).status).toBe(409)

    const reativar = await alterar(sala.id, { ativo: true })
    expect(reativar.body).toMatchObject({ ativo: true, ativoEfetivo: true })
    expect((await listar('?ativo=true')).map((l) => l.nome)).toEqual(['Sala', 'Arara'])
  })

  it('não desativa um local com estoque no ramo; depois de esvaziar, desativa', async () => {
    const c = await criarCenario(app)
    const arara = await criarLocal(app, { nome: 'Arara', paiId: c.salaA, tipo: 'ARARA' })
    const entrada = await darEntrada(app, c, { varianteId: c.unitaria, localId: arara.id, qtd: 3 })
    await darEntrada(app, c, { varianteId: c.quantidade, localId: arara.id, qtd: 11 })

    const recusa = await alterar(c.salaA, { ativo: false })
    expect(recusa.status).toBe(409)
    expect(detalhes(recusa.body)).toEqual([
      { path: 'ativo', message: 'Transfira as 14 peças antes de desativar' },
    ])

    // tira as peças do ramo e tenta de novo
    await mover(app, c.usuarioId, {
      tipo: 'TRANSFERENCIA_LOCAL',
      unidades: entrada.unidadesCriadas.map((u) => u.id),
      saldos: [
        {
          varianteId: c.quantidade,
          condicao: 'NOVA',
          statusDe: 'DISPONIVEL',
          localDeId: arara.id,
          qtd: 11,
        },
      ],
      parametros: { localParaId: c.salaB },
      motivo: null,
      fotoIds: [],
    })
    expect((await alterar(c.salaA, { ativo: false })).status).toBe(200)
  })

  it('conta as unidades e as peças que estão no próprio local', async () => {
    const c = await criarCenario(app)
    const arara = await criarLocal(app, { nome: 'Arara', paiId: c.salaA, tipo: 'ARARA' })
    await darEntrada(app, c, { varianteId: c.unitaria, localId: arara.id, qtd: 3 })
    await darEntrada(app, c, { varianteId: c.quantidade, localId: arara.id, qtd: 8 })
    await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 2 })

    const arvore = await listar()
    const doLocal = (id: string) => arvore.find((x) => x.id === id)
    expect(doLocal(arara.id)).toMatchObject({ unidades: 3, pecas: 8 })
    expect(doLocal(c.salaA)).toMatchObject({ unidades: 0, pecas: 2 })
    expect(doLocal(c.salaB)).toMatchObject({ unidades: 0, pecas: 0 })
  })

  it('valida o corpo, o identificador e a existência', async () => {
    expect((await criar({ nome: 'X', tipo: 'GALPAO', paiId: null })).status).toBe(400)
    expect((await criar({ nome: '', tipo: 'SALA', paiId: null })).status).toBe(400)
    expect((await alterar('nao-e-uuid', {})).status).toBe(400)
    expect((await alterar('019a0000-0000-7000-8000-000000000000', { nome: 'Y' })).status).toBe(404)
  })

  it('permissões: atendente lê a árvore e não escreve; 403 vem antes da validação', async () => {
    await criarLocal(app, { nome: 'Sala' })
    const atendente = await sessaoDe(app, 'ATENDENTE')
    const almoxarife = await sessaoDe(app, 'ALMOXARIFE')
    const leitura = await http().get('/api/almoxarifado/locais').set('Authorization', atendente)
    expect(leitura.status).toBe(200)
    expect((await criar({ nome: 'Nova', tipo: 'SALA', paiId: null }, atendente)).status).toBe(403)
    expect((await criar({}, atendente)).status).toBe(403)
    expect((await criar({ nome: 'Nova', tipo: 'SALA', paiId: null }, almoxarife)).status).toBe(201)
    expect((await http().get('/api/almoxarifado/locais')).status).toBe(401)
  })
})
