import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { PrismaService } from '../src/prisma/prisma.service'
import {
  conferirConsistencia,
  criarCenario,
  criarFornecedor,
  darEntrada,
  estoqueDe,
  mover,
  sessaoDe,
  type Cenario,
} from './almoxarifado-util'
import { criarApp } from './helpers'

interface ItemLote {
  varianteId: string
  rastreioEsperado: string
  condicao: string
  localId: string
  qtd: number
  custoUnit: number | null
  codigos: string[] | null
  corrigeBaixaId: string | null
}
interface LoteResposta {
  id: string
  numero: number
  tipo: string
  data: string
  fornecedor: { id: string; nome: string } | null
  totalItens: number
  totalPecas: number
  totalUnidades: number
  custoTotal: number | null
  importado: boolean
  criadoPor: { nome: string }
  itens: {
    rastreio: string
    condicao: string
    qtd: number
    local: { caminho: string }
    variante: { rotulo: string }
  }[]
}
interface ErroResposta {
  code: string
  details?: { path: string; message: string }[]
}

describe('almoxarifado: lotes de entrada', () => {
  let app: NestExpressApplication
  let c: Cenario
  let admin: string
  const http = () => request(app.getHttpServer())
  const prisma = () => app.get(PrismaService)

  beforeAll(async () => {
    app = await criarApp()
  })
  afterAll(async () => {
    await app.close()
  })
  beforeEach(async () => {
    admin = await sessaoDe(app, 'ADMIN')
    c = await criarCenario(app)
  })
  afterEach(async () => {
    await conferirConsistencia(app)
  })

  const item = (sobrescritas: Partial<ItemLote> = {}): ItemLote => ({
    varianteId: c.unitaria,
    rastreioEsperado:
      sobrescritas.varianteId === c.quantidade || sobrescritas.varianteId === c.quantidadeB
        ? 'QUANTIDADE'
        : 'UNITARIO',
    condicao: 'NOVA',
    localId: c.salaA,
    qtd: 1,
    custoUnit: null,
    codigos: null,
    corrigeBaixaId: null,
    ...sobrescritas,
  })
  const lote = (itens: ItemLote[], extra: object = {}) => ({
    tipo: 'COMPRA',
    data: '2026-01-10',
    fornecedorId: null,
    obs: null,
    itens,
    ...extra,
  })
  const criar = (corpo: object, token = admin) =>
    http().post('/api/almoxarifado/lotes').set('Authorization', token).send(corpo)
  const erro = (corpo: unknown) => corpo as ErroResposta

  describe('rastreio esperado', () => {
    it('rastreio diferente do atual é 409 em itens.N.varianteId', async () => {
      const res = await criar(lote([item({ rastreioEsperado: 'QUANTIDADE' })]))
      expect(res.status).toBe(409)
      expect(erro(res.body).details?.[0]).toMatchObject({ path: 'itens.0.varianteId' })
      expect(erro(res.body).details?.[0]?.message).toContain('O controle desta peça mudou para')
      expect(await prisma().loteEntrada.count()).toBe(0)
    })

    it('rastreioEsperado ausente é 400', async () => {
      const semCampo: Record<string, unknown> = { ...item() }
      delete semCampo.rastreioEsperado
      const res = await criar(lote([semCampo as unknown as ItemLote]))
      expect(res.status).toBe(400)
    })
  })

  describe('compra', () => {
    it('cria o lote, as unidades e o saldo, e devolve o detalhe', async () => {
      const fornecedor = await criarFornecedor(app, { nome: 'Malharia Sol' })
      const res = await criar(
        lote(
          [
            item({ qtd: 3, custoUnit: 8500 }),
            item({ varianteId: c.quantidade, qtd: 40, custoUnit: 1250 }),
          ],
          { fornecedorId: fornecedor.id, obs: 'Primeira compra' },
        ),
      )
      expect(res.status).toBe(201)
      const corpo = res.body as LoteResposta
      expect(corpo).toMatchObject({
        numero: 1,
        tipo: 'COMPRA',
        data: '2026-01-10',
        fornecedor: { nome: 'Malharia Sol' },
        importado: false,
        totalItens: 2,
        totalPecas: 43,
        totalUnidades: 3,
        custoTotal: 3 * 8500 + 40 * 1250,
      })
      expect(corpo.itens).toMatchObject([
        {
          rastreio: 'UNITARIO',
          condicao: 'NOVA',
          qtd: 3,
          local: { caminho: 'Sala A' },
          variante: { rotulo: 'Beca tradicional M Preta' },
        },
        { rastreio: 'QUANTIDADE', qtd: 40 },
      ])

      const { unidades } = await estoqueDe(app, c.unitaria)
      expect(unidades).toHaveLength(3)
      for (const u of unidades) {
        // custo e data herdados do lote (RA-03)
        expect(u.custo).toBe(8500)
        expect(u.adquiridaEm.toISOString().slice(0, 10)).toBe('2026-01-10')
        expect(u.loteItemId).not.toBeNull()
      }
      expect((await estoqueDe(app, c.quantidade)).saldos).toMatchObject([{ qtd: 40 }])
      const livro = await prisma().movimento.findMany({ where: { loteItemId: { not: null } } })
      expect(livro).toHaveLength(4)
    })

    it('custo nulo é aceito e o total do lote fica nulo', async () => {
      const res = await criar(lote([item({ qtd: 2 })]))
      expect(res.status).toBe(201)
      expect((res.body as LoteResposta).custoTotal).toBeNull()
      expect((await estoqueDe(app, c.unitaria)).unidades[0]?.custo).toBeNull()
    })

    it('a etiqueta da compra é sempre gerada: código informado é 400', async () => {
      const res = await criar(lote([item({ qtd: 1, codigos: ['AC-0412'] })]))
      expect(res.status).toBe(400)
      expect(erro(res.body).details?.[0]?.path).toBe('itens.0.codigos')
    })

    it('fornecedor que não existe ou está inativo é 400 em fornecedorId', async () => {
      const inativo = await criarFornecedor(app, { nome: 'Antigo', ativo: false })
      for (const fornecedorId of [inativo.id, '019a0000-0000-7000-8000-000000000000']) {
        const res = await criar(lote([item()], { fornecedorId }))
        expect(res.status).toBe(400)
        expect(erro(res.body).details?.[0]?.path).toBe('fornecedorId')
      }
      expect(await prisma().loteEntrada.count()).toBe(0)
    })

    it('numera os lotes em sequência', async () => {
      await criar(lote([item()]))
      const segundo = await criar(lote([item({ varianteId: c.quantidade, qtd: 5 })]))
      expect((segundo.body as LoteResposta).numero).toBe(2)
    })
  })

  describe('acervo legado', () => {
    const legado = (itens: ItemLote[], extra: object = {}) =>
      lote(itens, { tipo: 'LEGADO', ...extra })

    it('entra com a condição avaliada e o código que já está na peça', async () => {
      const res = await criar(
        legado([item({ condicao: 'USADA', qtd: 2, codigos: ['AC-0412', 'ac-0413'] })]),
      )
      expect(res.status).toBe(201)
      const { unidades } = await estoqueDe(app, c.unitaria)
      expect(unidades.map((u) => [u.codigo, u.condicao, u.usos])).toEqual([
        ['AC-0412', 'USADA', 0],
        ['AC-0413', 'USADA', 0],
      ])
    })

    it('sem códigos, o sistema gera; por quantidade, soma no saldo com a condição informada', async () => {
      const res = await criar(
        legado([
          item({ condicao: 'SEMINOVA', qtd: 2 }),
          item({ varianteId: c.quantidade, condicao: 'DESGASTADA', qtd: 30 }),
        ]),
      )
      expect(res.status).toBe(201)
      const { unidades } = await estoqueDe(app, c.unitaria)
      expect(unidades.map((u) => u.codigo)).toEqual(['B0000018', 'B0000026'])
      expect((await estoqueDe(app, c.quantidade)).saldos).toMatchObject([
        { condicao: 'DESGASTADA', qtd: 30 },
      ])
    })

    it('fornecedor em lote de acervo é 400 em fornecedorId', async () => {
      const fornecedor = await criarFornecedor(app)
      const res = await criar(legado([item()], { fornecedorId: fornecedor.id }))
      expect(res.status).toBe(400)
      expect(erro(res.body).details?.[0]?.path).toBe('fornecedorId')
    })

    it('código no formato reservado é 400; código repetido no lote também', async () => {
      const reservado = await criar(legado([item({ qtd: 1, codigos: ['B0000099'] })]))
      expect(reservado.status).toBe(400)
      expect(erro(reservado.body).details?.[0]?.path).toBe('itens.0.codigos.0')

      const repetido = await criar(
        legado([
          item({ qtd: 1, codigos: ['AC-1'] }),
          item({ qtd: 1, condicao: 'USADA', codigos: ['AC-1'] }),
        ]),
      )
      expect(repetido.status).toBe(400)
      expect(erro(repetido.body).details?.[0]?.path).toBe('itens.1.codigos.0')
    })

    it('código já usado por outra unidade é 409 no código e nada é gravado', async () => {
      await criar(legado([item({ qtd: 1, codigos: ['AC-0500'] })]))
      const res = await criar(legado([item({ qtd: 2, codigos: ['AC-0501', 'AC-0500'] })]))
      expect(res.status).toBe(409)
      expect(erro(res.body).details).toEqual([
        { path: 'itens.0.codigos.1', message: 'Já existe uma unidade com este código' },
      ])
      expect(await prisma().unidade.count()).toBe(1)
      expect(await prisma().loteEntrada.count()).toBe(1)
    })

    it('código em peça por quantidade é 400', async () => {
      const res = await criar(
        legado([item({ varianteId: c.quantidade, qtd: 1, codigos: ['AC-9'] })]),
      )
      expect(res.status).toBe(400)
      expect(erro(res.body).details?.[0]?.path).toBe('itens.0.codigos')
    })
  })

  describe('limites e referências', () => {
    it('unidades por item (500) e por lote (2000)', async () => {
      const grande = await criar(lote([item({ qtd: 501 })]))
      expect(grande.status).toBe(400)
      expect(erro(grande.body).details?.[0]?.path).toBe('itens.0.qtd')
      const total = await criar(lote(Array.from({ length: 5 }, () => item({ qtd: 500 }))))
      expect(total.status).toBe(400)
      expect(erro(total.body).details?.[0]?.path).toBe('itens')
      expect(await prisma().loteEntrada.count()).toBe(0)
    })

    it('mais de 100 itens e data futura são 400 pelo schema', async () => {
      const muitos = await criar(lote(Array.from({ length: 101 }, () => item())))
      expect(muitos.status).toBe(400)
      const futuro = await criar(lote([item()], { data: '2999-01-01' }))
      expect(futuro.status).toBe(400)
      expect(erro(futuro.body).details?.[0]?.path).toBe('data')
    })

    it('variante inativa, tipo inativo e local inativo são 409 no campo do item', async () => {
      await prisma().variante.update({ where: { id: c.quantidadeB }, data: { ativo: false } })
      const variante = await criar(lote([item({ varianteId: c.quantidadeB })]))
      expect(variante.status).toBe(409)
      expect(erro(variante.body).details?.[0]?.path).toBe('itens.0.varianteId')

      const tipo = await prisma().tipoPeca.findFirstOrThrow({ where: { nome: 'Capelo' } })
      await prisma().tipoPeca.update({ where: { id: tipo.id }, data: { ativo: false } })
      const doTipo = await criar(lote([item({ varianteId: c.quantidade })]))
      expect(doTipo.status).toBe(409)
      expect(erro(doTipo.body).details?.[0]?.path).toBe('itens.0.varianteId')

      await prisma().local.update({ where: { id: c.salaB }, data: { ativo: false } })
      const local = await criar(lote([item({ localId: c.salaB })]))
      expect(local.status).toBe(409)
      expect(erro(local.body).details?.[0]?.path).toBe('itens.0.localId')
    })

    it('variante ou local que não existe é 400', async () => {
      const inexistente = '019a0000-0000-7000-8000-000000000000'
      const res = await criar(
        lote([item({ varianteId: inexistente }), item({ localId: inexistente })]),
      )
      expect(res.status).toBe(400)
      expect(erro(res.body).details).toEqual([
        { path: 'itens.0.varianteId', message: 'Variante não encontrada.' },
        { path: 'itens.1.localId', message: 'Local de destino não encontrado.' },
      ])
    })

    it('um item inválido entre vários não grava nada (nem o cabeçalho)', async () => {
      await prisma().local.update({ where: { id: c.salaB }, data: { ativo: false } })
      const res = await criar(
        lote([
          item({ qtd: 3 }),
          item({ varianteId: c.quantidade, qtd: 4 }),
          item({ localId: c.salaB }),
        ]),
      )
      expect(res.status).toBe(409)
      expect(await prisma().loteEntrada.count()).toBe(0)
      expect(await prisma().loteItem.count()).toBe(0)
      expect(await prisma().unidade.count()).toBe(0)
      expect(await prisma().movimento.count()).toBe(0)
      expect(await prisma().saldo.count()).toBe(0)
    })
  })

  describe('correção de baixa (RA-05)', () => {
    async function baixar(): Promise<{ baixaId: string; codigo: string }> {
      const res = await criar(lote([item({ qtd: 1 })]))
      expect(res.status).toBe(201)
      const unidade = (await estoqueDe(app, c.unitaria)).unidades[0]
      if (!unidade) throw new Error('unidade não criada')
      await mover(app, c.usuarioId, {
        tipo: 'BAIXA',
        unidades: [unidade.id],
        saldos: [],
        motivoBaixa: 'AVARIA',
        motivo: 'Baixa por engano',
        fotoIds: [],
      })
      const baixa = await prisma().movimento.findFirstOrThrow({ where: { tipo: 'BAIXA' } })
      return { baixaId: baixa.id, codigo: unidade.codigo }
    }
    const correcao = (baixaId: string, extra: Partial<ItemLote> = {}) =>
      criar(
        lote([item({ condicao: 'USADA', qtd: 1, corrigeBaixaId: baixaId, ...extra })], {
          tipo: 'LEGADO',
        }),
      )

    it('uma entrada de acervo corrige a baixa: unidade nova, código novo, origem registrada', async () => {
      const { baixaId, codigo } = await baixar()
      const res = await correcao(baixaId)
      expect(res.status).toBe(201)
      const entrada = await prisma().movimento.findFirstOrThrow({
        where: { tipo: 'ENTRADA_LEGADO' },
      })
      expect(entrada.origemRef).toBe(`baixa:${baixaId}`)
      const unidades = await prisma().unidade.findMany({ orderBy: { numero: 'asc' } })
      expect(unidades).toHaveLength(2)
      expect(unidades[0]).toMatchObject({ codigo, status: 'BAIXADA' })
      expect(unidades[1]?.codigo).not.toBe(codigo)
      expect(unidades[1]).toMatchObject({ status: 'DISPONIVEL', condicao: 'USADA' })
    })

    it('a mesma baixa só pode ser corrigida uma vez', async () => {
      const { baixaId } = await baixar()
      expect((await correcao(baixaId)).status).toBe(201)
      const segunda = await correcao(baixaId)
      expect(segunda.status).toBe(409)
      expect(erro(segunda.body).details?.[0]?.path).toBe('itens.0.corrigeBaixaId')
    })

    it('a baixa tem de existir e ser da mesma variante', async () => {
      const { baixaId } = await baixar()
      const inexistente = await correcao('019a0000-0000-7000-8000-000000000000')
      expect(inexistente.status).toBe(400)
      expect(erro(inexistente.body).details?.[0]?.path).toBe('itens.0.corrigeBaixaId')
      const outra = await correcao(baixaId, { varianteId: c.quantidade })
      expect(outra.status).toBe(400)
      expect(erro(outra.body).details?.[0]?.path).toBe('itens.0.corrigeBaixaId')
    })

    it('só em lote de acervo e só com uma peça por vez em peça com etiqueta', async () => {
      const { baixaId } = await baixar()
      const emCompra = await criar(lote([item({ qtd: 1, corrigeBaixaId: baixaId })]))
      expect(emCompra.status).toBe(400)
      const varias = await correcao(baixaId, { qtd: 2 })
      expect(varias.status).toBe(400)
      expect(erro(varias.body).details?.[0]?.path).toBe('itens.0.qtd')
    })

    describe('peça por quantidade', () => {
      async function baixarQuantidade(qtd: number): Promise<string> {
        await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 10 })
        await mover(app, c.usuarioId, {
          tipo: 'BAIXA',
          unidades: [],
          saldos: [
            {
              varianteId: c.quantidade,
              condicao: 'NOVA',
              statusDe: 'DISPONIVEL',
              localDeId: c.salaA,
              qtd,
            },
          ],
          motivoBaixa: 'AVARIA',
          motivo: 'Baixa por engano',
          fotoIds: [],
        })
        return (await prisma().movimento.findFirstOrThrow({ where: { tipo: 'BAIXA' } })).id
      }
      const correcaoDeQuantidade = (baixaId: string, qtd: number) =>
        correcao(baixaId, { varianteId: c.quantidade, qtd })

      it('aceita de 1 até a quantidade da baixa e nunca mais que ela', async () => {
        const baixaId = await baixarQuantidade(5)
        const demais = await correcaoDeQuantidade(baixaId, 6)
        expect(demais.status).toBe(409)
        expect(erro(demais.body).details?.[0]?.path).toBe('itens.0.qtd')
        const parcial = await correcaoDeQuantidade(baixaId, 3)
        expect(parcial.status).toBe(201)
        const saldo = await prisma().saldo.findFirstOrThrow({
          where: { varianteId: c.quantidade, condicao: 'USADA' },
        })
        expect(saldo.qtd).toBe(3)
      })

      it('a baixa corrigida pela quantidade inteira também só é corrigida uma vez', async () => {
        const baixaId = await baixarQuantidade(4)
        expect((await correcaoDeQuantidade(baixaId, 4)).status).toBe(201)
        const segunda = await correcaoDeQuantidade(baixaId, 1)
        expect(segunda.status).toBe(409)
        expect(erro(segunda.body).details?.[0]?.path).toBe('itens.0.corrigeBaixaId')
      })
    })
  })

  describe('consulta e permissões', () => {
    it('lista os lotes, mais novo primeiro, com busca e filtros', async () => {
      const fornecedor = await criarFornecedor(app, { nome: 'Malharia Sol' })
      await criar(lote([item()], { fornecedorId: fornecedor.id, obs: 'Becas de março' }))
      await criar(lote([item({ condicao: 'USADA' })], { tipo: 'LEGADO', obs: 'Acervo antigo' }))
      const get = async (query: string) =>
        (await http().get(`/api/almoxarifado/lotes${query}`).set('Authorization', admin)).body as {
          data: LoteResposta[]
          meta: { total: number }
        }
      expect((await get('')).data.map((l) => l.numero)).toEqual([2, 1])
      expect((await get('?sort=numero&order=asc')).data.map((l) => l.numero)).toEqual([1, 2])
      expect((await get('?tipo=LEGADO')).data.map((l) => l.numero)).toEqual([2])
      expect((await get(`?fornecedorId=${fornecedor.id}`)).data.map((l) => l.numero)).toEqual([1])
      expect((await get('?q=2')).data.map((l) => l.numero)).toEqual([2])
      expect((await get('?q=marco')).data).toHaveLength(0)
      expect((await get('?q=mar%C3%A7o')).data.map((l) => l.numero)).toEqual([1])
      expect((await get('?q=sol')).data.map((l) => l.numero)).toEqual([1])
      expect((await get('')).meta.total).toBe(2)
    })

    it('detalhe do lote e 404 para lote que não existe', async () => {
      const criado = (await criar(lote([item({ qtd: 2 })]))).body as LoteResposta
      const res = await http()
        .get(`/api/almoxarifado/lotes/${criado.id}`)
        .set('Authorization', admin)
      expect(res.status).toBe(200)
      expect((res.body as LoteResposta).itens).toHaveLength(1)
      const nada = await http()
        .get('/api/almoxarifado/lotes/019a0000-0000-7000-8000-000000000000')
        .set('Authorization', admin)
      expect(nada.status).toBe(404)
    })

    it('permissões: almoxarife cria e lê, atendente não faz nem uma coisa nem outra', async () => {
      const almoxarife = await sessaoDe(app, 'ALMOXARIFE')
      const atendente = await sessaoDe(app, 'ATENDENTE')
      expect((await criar(lote([item()]), almoxarife)).status).toBe(201)
      expect(
        (await http().get('/api/almoxarifado/lotes').set('Authorization', almoxarife)).status,
      ).toBe(200)
      expect((await criar(lote([item()]), atendente)).status).toBe(403)
      expect((await criar({}, atendente)).status).toBe(403)
      expect(
        (await http().get('/api/almoxarifado/lotes').set('Authorization', atendente)).status,
      ).toBe(403)
      expect((await http().get('/api/almoxarifado/lotes')).status).toBe(401)
    })
  })
})
