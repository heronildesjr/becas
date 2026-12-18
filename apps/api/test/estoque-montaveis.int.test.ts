import type { NestExpressApplication } from '@nestjs/platform-express'
import type { MontaveisDoKit, MontaveisPorCor, ResultadoRecorte } from '@becas/shared'
import request from 'supertest'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { PrismaService } from '../src/prisma/prisma.service'
import { conferirConsistencia, criarLocal, darEntrada, mover } from './almoxarifado-util'
import {
  criarGrade,
  criarKit,
  criarModelo,
  criarTipo,
  criarVariante,
  sessaoDe,
} from './catalogo-util'
import { criarApp, criarUsuario } from './helpers'

// Dataset fixo do §3.4 do plano da F3, montado por entradas e movimentos reais do motor. Os números
// esperados são os da conta à mão do plano (nos dois recortes, por cor e por tamanho).

interface Dataset {
  kitId: string
  becaPretoG: string
  modeloCapeloClassico: string
  tipoFaixa: string
}

describe('estoque: montáveis pela API', () => {
  let app: NestExpressApplication
  let admin: string
  let d: Dataset
  const http = () => request(app.getHttpServer())

  beforeAll(async () => {
    app = await criarApp()
  })
  afterAll(async () => {
    await app.close()
  })
  afterEach(async () => {
    await conferirConsistencia(app)
  })

  async function montarDataset(): Promise<Dataset> {
    const { usuario } = await criarUsuario(app, { email: 'dataset@exemplo.local' })
    const u = { usuarioId: usuario.id }
    const local = (await criarLocal(app, { nome: 'Sala do acervo' })).id

    const gBeca = await criarGrade(app, { nome: 'Becas', tamanhos: ['P', 'M', 'G'] })
    const gCapelo = await criarGrade(app, { nome: 'Capelos', tamanhos: ['56', '58'] })
    const gUnico = await criarGrade(app, { nome: 'Único', tamanhos: ['Único'] })
    const tam = (g: { tamanhos: { id: string; rotulo: string }[] }, rotulo: string) =>
      g.tamanhos.find((t) => t.rotulo === rotulo)?.id ?? ''

    const beca = await criarTipo(app, { gradeId: gBeca.id, nome: 'Beca' })
    const capelo = await criarTipo(app, { gradeId: gCapelo.id, nome: 'Capelo' })
    const faixa = await criarTipo(app, {
      gradeId: gUnico.id,
      nome: 'Faixa',
      rastreio: 'QUANTIDADE',
    })
    const borla = await criarTipo(app, {
      gradeId: gUnico.id,
      nome: 'Borla',
      rastreio: 'QUANTIDADE',
    })
    const mBeca = await criarModelo(app, { tipoPecaId: beca.id, nome: 'Beca tradicional' })
    const mClassico = await criarModelo(app, { tipoPecaId: capelo.id, nome: 'Capelo clássico' })
    const mLuxo = await criarModelo(app, { tipoPecaId: capelo.id, nome: 'Capelo luxo' })
    const mFaixa = await criarModelo(app, { tipoPecaId: faixa.id, nome: 'Faixa de cetim' })
    const mBorla = await criarModelo(app, { tipoPecaId: borla.id, nome: 'Borla de seda' })

    const variante = async (modeloId: string, tamanhoId: string, cor: string) =>
      (await criarVariante(app, { modeloId, tamanhoId, cor })).id
    const becaP = await variante(mBeca.id, tam(gBeca, 'P'), 'Preto')
    const becaM = await variante(mBeca.id, tam(gBeca, 'M'), 'Preto')
    const becaG = await variante(mBeca.id, tam(gBeca, 'G'), 'Preto')
    const becaAzulM = await variante(mBeca.id, tam(gBeca, 'M'), 'Azul')
    const capelo56 = await variante(mClassico.id, tam(gCapelo, '56'), 'Preto')
    const capelo58 = await variante(mClassico.id, tam(gCapelo, '58'), 'Preto')
    const capeloBranco58 = await variante(mClassico.id, tam(gCapelo, '58'), 'Branco')
    const luxo58 = await variante(mLuxo.id, tam(gCapelo, '58'), 'Preto')
    const faixaAzul = await variante(mFaixa.id, tam(gUnico, 'Único'), 'Azul royal')
    const faixaVerde = await variante(mFaixa.id, tam(gUnico, 'Único'), 'Verde')
    const borlaAzul = await variante(mBorla.id, tam(gUnico, 'Único'), 'Azul royal')

    const entrar = async (
      varianteId: string,
      qtd: number,
      condicao: 'NOVA' | 'SEMINOVA' | 'USADA' | 'DESGASTADA' | 'INSERVIVEL',
    ) => {
      const r = await darEntrada(app, u, {
        varianteId,
        localId: local,
        qtd,
        condicao,
        tipo: condicao === 'NOVA' ? 'ENTRADA_COMPRA' : 'ENTRADA_LEGADO',
      })
      return r.unidadesCriadas.map((x) => x.id)
    }
    const operar = (
      tipo: 'SAIDA' | 'ENVIO_HIGIENIZACAO' | 'ENVIO_MANUTENCAO',
      unidades: string[],
      parametros: { destino?: 'EM_USO' } = {},
      motivo: string | null = null,
    ) => mover(app, usuario.id, { tipo, unidades, saldos: [], parametros, motivo, fotoIds: [] })

    // Beca Preto P: DISPONIVEL USADA 3; DISPONIVEL DESGASTADA 1; EM_USO SEMINOVA 1
    await entrar(becaP, 3, 'USADA')
    await entrar(becaP, 1, 'DESGASTADA')
    await operar('SAIDA', await entrar(becaP, 1, 'SEMINOVA'), { destino: 'EM_USO' })
    // Beca Preto M: DISPONIVEL NOVA 5; HIGIENIZACAO USADA 2; MANUTENCAO NOVA 1
    await entrar(becaM, 5, 'NOVA')
    await operar('ENVIO_HIGIENIZACAO', await entrar(becaM, 2, 'USADA'))
    await operar('ENVIO_MANUTENCAO', await entrar(becaM, 1, 'NOVA'), {}, 'Zíper solto')
    // Beca Preto G: DISPONIVEL SEMINOVA 1; Beca Azul M: DISPONIVEL NOVA 4
    await entrar(becaG, 1, 'SEMINOVA')
    await entrar(becaAzulM, 4, 'NOVA')
    // Capelo clássico Preto 56: SEMINOVA 5, USADA 2; Preto 58: NOVA 2 + EM_USO NOVA 1
    await entrar(capelo56, 5, 'SEMINOVA')
    await entrar(capelo56, 2, 'USADA')
    await entrar(capelo58, 2, 'NOVA')
    await operar('SAIDA', await entrar(capelo58, 1, 'NOVA'), { destino: 'EM_USO' })
    // Capelo clássico Branco 58: NOVA 1; Capelo luxo Preto 58: NOVA 5
    await entrar(capeloBranco58, 1, 'NOVA')
    await entrar(luxo58, 5, 'NOVA')
    // Faixa Azul royal: saldo USADA 9, INSERVIVEL 3, fora EM_USO NOVA 2
    await entrar(faixaAzul, 9, 'USADA')
    await entrar(faixaAzul, 3, 'INSERVIVEL')
    await entrar(faixaAzul, 2, 'NOVA')
    await mover(app, usuario.id, {
      tipo: 'SAIDA',
      unidades: [],
      saldos: [
        {
          varianteId: faixaAzul,
          condicao: 'NOVA',
          statusDe: 'DISPONIVEL',
          localDeId: local,
          qtd: 2,
        },
      ],
      parametros: { destino: 'EM_USO' },
      motivo: null,
      fotoIds: [],
    })
    // Faixa Verde: NOVA 4; Borla Azul royal: NOVA 1
    await entrar(faixaVerde, 4, 'NOVA')
    await entrar(borlaAzul, 1, 'NOVA')

    const kit = await criarKit(app, {
      nome: 'Kit de teste',
      itens: [
        { tipoPecaId: beca.id, corFixa: 'Preto' },
        { tipoPecaId: capelo.id, modeloId: mClassico.id, condicaoMin: 'SEMINOVA' },
        { tipoPecaId: faixa.id, qtd: 2, regraCor: 'POR_TURMA' },
        { tipoPecaId: borla.id, obrigatorio: false, regraCor: 'POR_TURMA' },
      ],
    })
    return {
      kitId: kit.id,
      becaPretoG: becaG,
      modeloCapeloClassico: mClassico.id,
      tipoFaixa: faixa.id,
    }
  }

  beforeEach(async () => {
    admin = await sessaoDe(app, 'ADMIN')
    d = await montarDataset()
  })

  const listar = async (query: Record<string, string> = {}, sessao = admin) => {
    const res = await http().get('/api/estoque/montaveis').query(query).set('Authorization', sessao)
    return res
  }
  const doKit = async (query: Record<string, string> = {}): Promise<MontaveisDoKit> => {
    const res = await listar({ kitId: d.kitId, ...query })
    expect(res.status).toBe(200)
    const kit = (res.body as { data: MontaveisDoKit[] }).data[0]
    if (!kit) throw new Error('kit ausente na resposta')
    return kit
  }
  const daCor = (kit: MontaveisDoKit, cor: string): MontaveisPorCor => {
    const achada = kit.cores.find((c) => c.cor === cor)
    if (!achada) throw new Error(`cor ${cor} ausente`)
    return achada
  }
  const kitsPorItem = (r: ResultadoRecorte) => r.itens.map((i) => i.kits)
  const porTamanho = (r: ResultadoRecorte, rotulo: string) =>
    r.porTamanho.find((p) => p.rotulo === rotulo)?.tamanhos ?? []

  it('recorte AGORA: os números do §3.4 por cor, por item e por tamanho', async () => {
    const kit = await doKit()
    expect(kit.cores.map((c) => c.cor)).toEqual(['Azul royal', 'Verde'])
    expect(kit.amostra.pecas).toBe(53)

    const azul = daCor(kit, 'Azul royal').recortes.AGORA
    expect(azul.total).toBe(4)
    expect(azul.gargalos.map((g) => g.rotulo)).toEqual(['Faixa'])
    expect(kitsPorItem(azul)).toEqual([9, 8, 4, 1])
    expect(azul.itens.map((i) => i.sobra).slice(0, 3)).toEqual([5, 4, 1])
    expect(azul.proximo?.liberam).toBe(4)
    expect(azul.proximo?.pecas).toEqual([
      expect.objectContaining({ rotulo: 'Faixa', cor: 'Azul royal', qtd: 8 }),
    ])
    const becaAzul = porTamanho(azul, 'Beca')
    expect(becaAzul.map((t) => [t.rotulo, t.total])).toEqual([
      ['P', 3],
      ['M', 4],
      ['G', 1],
    ])
    expect(becaAzul[1]?.gargalos.map((g) => g.rotulo)).toEqual(['Faixa'])
    expect(becaAzul[2]?.proximo?.liberam).toBe(3)
    const capeloAzul = porTamanho(azul, 'Capelo clássico')
    expect(capeloAzul.map((t) => [t.rotulo, t.total])).toEqual([
      ['56', 4],
      ['58', 3],
    ])

    const verde = daCor(kit, 'Verde').recortes.AGORA
    expect(verde.total).toBe(2)
    expect(kitsPorItem(verde)).toEqual([9, 8, 2, 0])
    expect(verde.gargalos.map((g) => g.rotulo)).toEqual(['Faixa'])
    expect(verde.proximo).toEqual(
      expect.objectContaining({
        liberam: 6,
        pecas: [expect.objectContaining({ rotulo: 'Faixa', qtd: 12 })],
      }),
    )
  })

  it('recorte ACERVO: em uso e higienização contam, manutenção não; empate no capelo 56', async () => {
    const kit = await doKit()
    const azul = daCor(kit, 'Azul royal').recortes.ACERVO
    expect(azul.total).toBe(5)
    expect(kitsPorItem(azul)).toEqual([12, 9, 5, 1])
    expect(azul.gargalos.map((g) => g.rotulo)).toEqual(['Faixa'])
    expect(porTamanho(azul, 'Beca').map((t) => [t.rotulo, t.total])).toEqual([
      ['P', 4],
      ['M', 5],
      ['G', 1],
    ])
    const capelo = porTamanho(azul, 'Capelo clássico')
    expect(capelo.map((t) => [t.rotulo, t.total])).toEqual([
      ['56', 5],
      ['58', 4],
    ])
    expect(capelo[0]?.gargalos.map((g) => g.rotulo)).toEqual(['Capelo clássico', 'Faixa'])
    expect(daCor(kit, 'Verde').recortes.ACERVO.total).toBe(2)
  })

  it('filtra por cor (pela chave) e por kit; kit inativo fica fora; kitId inexistente dá 400', async () => {
    const soVerde = await doKit({ cor: 'VERDE' })
    expect(soVerde.cores.map((c) => c.cor)).toEqual(['Verde'])

    const outro = await criarKit(app, { nome: 'Kit inativo', ativo: false, itens: [] })
    const todos = await listar()
    expect((todos.body as { data: MontaveisDoKit[] }).data.map((k) => k.kit.nome)).toEqual([
      'Kit de teste',
    ])
    const inativo = await listar({ kitId: outro.id })
    expect(inativo.status).toBe(200)
    expect((inativo.body as { data: unknown[] }).data).toEqual([])

    const inexistente = await listar({ kitId: '0198a000-0000-7000-8000-000000000000' })
    expect(inexistente.status).toBe(400)
    expect((inexistente.body as { details: { path: string }[] }).details[0]?.path).toBe('kitId')
  })

  it('variante, modelo ou tipo inativo sai do cálculo', async () => {
    const prisma = app.get(PrismaService)
    await prisma.variante.update({ where: { id: d.becaPretoG }, data: { ativo: false } })
    let azul = daCor(await doKit(), 'Azul royal').recortes.AGORA
    expect(azul.itens[0]?.kits).toBe(8)

    await prisma.modelo.update({ where: { id: d.modeloCapeloClassico }, data: { ativo: false } })
    azul = daCor(await doKit(), 'Azul royal').recortes.AGORA
    expect(azul.itens[1]?.kits).toBe(0)
    expect(azul.total).toBe(0)

    await prisma.tipoPeca.update({ where: { id: d.tipoFaixa }, data: { ativo: false } })
    const semFaixa = await doKit()
    // sem faixa ativa não há cor de turma vinda dela: só a borla (opcional) indica Azul royal
    for (const cor of semFaixa.cores) expect(cor.recortes.AGORA.itens[2]?.kits).toBe(0)
  })

  it('ATENDENTE e ALMOXARIFE leem', async () => {
    for (const papel of ['ATENDENTE', 'ALMOXARIFE'] as const) {
      const res = await listar({}, await sessaoDe(app, papel))
      expect(res.status).toBe(200)
    }
  })
})
