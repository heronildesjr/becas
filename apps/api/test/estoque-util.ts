import type { NestExpressApplication } from '@nestjs/platform-express'
import type { Condicao, Contagem, ItemContagem, Paginado } from '@becas/shared'
import request from 'supertest'
import { expect } from 'vitest'
import { AlmoxarifadoService } from '../src/almoxarifado/almoxarifado.service'
import type { Comando } from '../src/almoxarifado/motor/comandos'
import { Prisma } from '../src/generated/prisma/client'
import { PrismaService } from '../src/prisma/prisma.service'
import { criarLocal, darEntrada } from './almoxarifado-util'
import { criarGrade, criarModelo, criarTipo, criarVariante } from './catalogo-util'
import { criarUsuario } from './helpers'

/**
 * Cenário dos testes de inventário: Sala > (Arara A, Arara B), Depósito à parte; becas e capelos
 * por unidade, faixas por quantidade.
 */
export interface CenarioInventario {
  usuarioId: string
  sala: string
  araraA: string
  araraB: string
  deposito: string
  tipoBeca: string
  tipoCapelo: string
  tipoFaixa: string
  becaM: string
  capelo: string
  faixaAzul: string
  faixaVerde: string
  /** Unidades de beca: 3 na Arara A e 1 na Arara B. */
  becasA: string[]
  becaB: string
  capeloA: string
}

export async function criarCenarioInventario(
  app: NestExpressApplication,
): Promise<CenarioInventario> {
  const { usuario } = await criarUsuario(app, { email: 'estoque@exemplo.local', nome: 'Estoque' })
  const u = { usuarioId: usuario.id }
  const sala = (await criarLocal(app, { nome: 'Sala do acervo' })).id
  const araraA = (await criarLocal(app, { nome: 'Arara A', paiId: sala, tipo: 'ARARA' })).id
  const araraB = (await criarLocal(app, { nome: 'Arara B', paiId: sala, tipo: 'ARARA' })).id
  const deposito = (await criarLocal(app, { nome: 'Depósito' })).id

  const grade = await criarGrade(app, { tamanhos: ['M'] })
  const tamanhoId = grade.tamanhos[0]?.id ?? ''
  const tipoBeca = (await criarTipo(app, { gradeId: grade.id, nome: 'Beca' })).id
  const tipoCapelo = (await criarTipo(app, { gradeId: grade.id, nome: 'Capelo' })).id
  const tipoFaixa = (
    await criarTipo(app, { gradeId: grade.id, nome: 'Faixa', rastreio: 'QUANTIDADE' })
  ).id
  const mBeca = await criarModelo(app, { tipoPecaId: tipoBeca, nome: 'Beca tradicional' })
  const mCapelo = await criarModelo(app, { tipoPecaId: tipoCapelo, nome: 'Capelo clássico' })
  const mFaixa = await criarModelo(app, { tipoPecaId: tipoFaixa, nome: 'Faixa de cetim' })
  const becaM = (await criarVariante(app, { modeloId: mBeca.id, tamanhoId, cor: 'Preto' })).id
  const capelo = (await criarVariante(app, { modeloId: mCapelo.id, tamanhoId, cor: 'Preto' })).id
  const faixaAzul = (await criarVariante(app, { modeloId: mFaixa.id, tamanhoId, cor: 'Azul' })).id
  const faixaVerde = (await criarVariante(app, { modeloId: mFaixa.id, tamanhoId, cor: 'Verde' })).id

  const ids = (r: { unidadesCriadas: { id: string }[] }) => r.unidadesCriadas.map((x) => x.id)
  const becasA = ids(await darEntrada(app, u, { varianteId: becaM, localId: araraA, qtd: 3 }))
  const [becaB] = ids(await darEntrada(app, u, { varianteId: becaM, localId: araraB, qtd: 1 }))
  const [capeloA] = ids(await darEntrada(app, u, { varianteId: capelo, localId: araraA, qtd: 1 }))
  await darEntrada(app, u, { varianteId: faixaAzul, localId: araraA, qtd: 10 })
  await darEntrada(app, u, {
    varianteId: faixaAzul,
    localId: araraB,
    qtd: 5,
    condicao: 'USADA',
    tipo: 'ENTRADA_LEGADO',
  })
  if (becaB === undefined || capeloA === undefined) throw new Error('cenário incompleto')
  return {
    usuarioId: usuario.id,
    sala,
    araraA,
    araraB,
    deposito,
    tipoBeca,
    tipoCapelo,
    tipoFaixa,
    becaM,
    capelo,
    faixaAzul,
    faixaVerde,
    becasA,
    becaB,
    capeloA,
  }
}

/** Atalhos HTTP das rotas de contagem, com a sessão dada. */
export function rotasDeContagem(app: NestExpressApplication) {
  const http = () => request(app.getHttpServer())
  const base = '/api/estoque/contagens'
  return {
    abrir: (sessao: string, corpo: object) =>
      http().post(base).set('Authorization', sessao).send(corpo),
    listar: (sessao: string, query: Record<string, string> = {}) =>
      http().get(base).query(query).set('Authorization', sessao),
    buscar: (sessao: string, id: string) =>
      http().get(`${base}/${id}`).set('Authorization', sessao),
    itens: (sessao: string, id: string, query: Record<string, string> = {}) =>
      http()
        .get(`${base}/${id}/itens`)
        .query({ pageSize: '100', ...query })
        .set('Authorization', sessao),
    ler: (sessao: string, id: string, localId: string, codigos: string[]) =>
      http().post(`${base}/${id}/leituras`).set('Authorization', sessao).send({ localId, codigos }),
    removerLeituras: (sessao: string, id: string, unidadeIds: string[]) =>
      http()
        .post(`${base}/${id}/leituras/remover`)
        .set('Authorization', sessao)
        .send({ unidadeIds }),
    contar: (
      sessao: string,
      id: string,
      itens: { varianteId: string; condicao: Condicao; localId: string; qtdContada: number }[],
    ) => http().post(`${base}/${id}/quantidades`).set('Authorization', sessao).send({ itens }),
    encerrar: (sessao: string, id: string, naoContadosComoZero = false) =>
      http()
        .post(`${base}/${id}/encerrar`)
        .set('Authorization', sessao)
        .send({ naoContadosComoZero }),
    reabrir: (sessao: string, id: string) =>
      http().post(`${base}/${id}/reabrir`).set('Authorization', sessao).send({}),
    aprovar: (sessao: string, id: string) =>
      http().post(`${base}/${id}/aprovar`).set('Authorization', sessao).send({}),
    cancelar: (sessao: string, id: string, motivo = 'Aberta por engano') =>
      http().post(`${base}/${id}/cancelar`).set('Authorization', sessao).send({ motivo }),
  }
}

export type Rotas = ReturnType<typeof rotasDeContagem>

/** Abre a contagem pela API e devolve o corpo (201 exigido). */
export async function abrirContagem(
  rotas: Rotas,
  sessao: string,
  corpo: { localId?: string | null; tipoPecaId?: string | null; cega?: boolean },
): Promise<Contagem> {
  const res = await rotas.abrir(sessao, {
    localId: corpo.localId ?? null,
    tipoPecaId: corpo.tipoPecaId ?? null,
    cega: corpo.cega ?? true,
  })
  expect(res.status, JSON.stringify(res.body)).toBe(201)
  return res.body as Contagem
}

export async function itensDe(rotas: Rotas, sessao: string, id: string, query = {}) {
  const res = await rotas.itens(sessao, id, query)
  expect(res.status, JSON.stringify(res.body)).toBe(200)
  return (res.body as Paginado<ItemContagem>).data
}

/** Código de uma unidade. */
export async function codigoDe(app: NestExpressApplication, unidadeId: string): Promise<string> {
  const u = await app
    .get(PrismaService)
    .unidade.findUniqueOrThrow({ where: { id: unidadeId }, select: { codigo: true } })
  return u.codigo
}

export const detalhesDe = (res: { body: unknown }) =>
  (res.body as { details?: { path: string; message: string }[] }).details ?? []

export const esperar = (ms: number) => new Promise<void>((resolver) => setTimeout(resolver, ms))

/**
 * Segura uma transação do motor aberta, com as travas e o `seq` já tomados, até `soltar()`.
 * `dentro` resolve quando o movimento foi gravado (ainda sem confirmar); `fim`, quando confirma.
 */
export function movimentoEmVoo(app: NestExpressApplication, usuarioId: string, comando: Comando) {
  let soltar: () => void = () => undefined
  const portao = new Promise<void>((resolver) => {
    soltar = resolver
  })
  let avisar: () => void = () => undefined
  const dentro = new Promise<void>((resolver) => {
    avisar = resolver
  })
  const fim = app.get(PrismaService).$transaction(
    async (tx) => {
      await app.get(AlmoxarifadoService).movimentar(comando, { usuarioId, tx })
      avisar()
      await portao
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 20_000 },
  )
  return { dentro, fim, soltar: () => soltar() }
}

/** Uma promessa e se ela já respondeu (para provar que uma rota espera uma trava). */
export function acompanhar<T>(promessa: PromiseLike<T>) {
  const estado = { respondeu: false }
  const resultado = Promise.resolve(promessa).then((valor) => {
    estado.respondeu = true
    return valor
  })
  return { estado, resultado }
}
