import type { NestExpressApplication } from '@nestjs/platform-express'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { limiarPendente, type Condicao, type ParametrosMovimento } from '@becas/shared'
import { PrismaService } from '../src/prisma/prisma.service'
import {
  conferirConsistencia,
  criarCenario,
  darEntrada,
  mover,
  type Cenario,
} from './almoxarifado-util'
import { criarApp } from './helpers'

describe('almoxarifado: condição das peças', () => {
  let app: NestExpressApplication
  let c: Cenario
  const prisma = () => app.get(PrismaService)

  beforeAll(async () => {
    app = await criarApp()
  })
  afterAll(async () => {
    await app.close()
  })
  beforeEach(async () => {
    c = await criarCenario(app)
  })
  afterEach(async () => {
    await conferirConsistencia(app)
  })

  async function novaUnidade(condicao: Condicao = 'NOVA'): Promise<string> {
    const r = await darEntrada(app, c, {
      varianteId: c.unitaria,
      localId: c.salaA,
      qtd: 1,
      condicao,
    })
    return r.unidadesCriadas[0]?.id ?? ''
  }
  const op = (
    tipo: 'SAIDA' | 'RETORNO' | 'MUDANCA_CONDICAO' | 'RESTAURACAO' | 'ENVIO_MANUTENCAO',
    id: string,
    parametros: ParametrosMovimento,
    motivo: string | null = null,
  ) =>
    mover(app, c.usuarioId, { tipo, unidades: [id], saldos: [], parametros, motivo, fotoIds: [] })
  const saiEVolta = async (id: string) => {
    await op('SAIDA', id, { destino: 'EM_USO' })
    await op('RETORNO', id, { destino: 'DISPONIVEL', localParaId: c.salaA })
  }
  const lida = (id: string) => prisma().unidade.findUniqueOrThrow({ where: { id } })

  describe('nova vira seminova só no primeiro uso concluído', () => {
    it('o primeiro retorno de EM_USO troca a condição; o segundo não muda nada', async () => {
      const id = await novaUnidade()
      await op('SAIDA', id, { destino: 'EM_USO' })
      expect(await lida(id)).toMatchObject({ condicao: 'NOVA', usos: 0 })
      await op('RETORNO', id, { destino: 'DISPONIVEL', localParaId: c.salaA })
      expect(await lida(id)).toMatchObject({ condicao: 'SEMINOVA', usos: 1 })
      await saiEVolta(id)
      expect(await lida(id)).toMatchObject({ condicao: 'SEMINOVA', usos: 2 })
    })

    it('retorno de uma peça só separada não é uso e não muda a condição', async () => {
      const id = await novaUnidade()
      await op('SAIDA', id, { destino: 'SEPARADA' })
      await op('RETORNO', id, { destino: 'DISPONIVEL', localParaId: c.salaB })
      expect(await lida(id)).toMatchObject({ condicao: 'NOVA', usos: 0, localId: c.salaB })
    })

    it.each(['SEMINOVA', 'USADA', 'DESGASTADA', 'INSERVIVEL'] as const)(
      'peça %s volta igual do primeiro uso',
      async (condicao) => {
        const id = await novaUnidade(condicao)
        await saiEVolta(id)
        expect(await lida(id)).toMatchObject({ condicao, usos: 1 })
      },
    )

    it('em saldo, a peça nova também vira seminova no retorno, sem contador', async () => {
      await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 2 })
      const alvo = {
        varianteId: c.quantidade,
        condicao: 'NOVA' as const,
        statusDe: 'DISPONIVEL' as const,
        localDeId: c.salaA,
        qtd: 2,
      }
      await mover(app, c.usuarioId, {
        tipo: 'SAIDA',
        unidades: [],
        saldos: [alvo],
        parametros: { destino: 'EM_USO' },
        motivo: null,
        fotoIds: [],
      })
      await mover(app, c.usuarioId, {
        tipo: 'RETORNO',
        unidades: [],
        saldos: [{ ...alvo, statusDe: 'EM_USO', localDeId: null }],
        parametros: { destino: 'DISPONIVEL', localParaId: c.salaA },
        motivo: null,
        fotoIds: [],
      })
      const saldos = await prisma().saldo.findMany({
        where: { varianteId: c.quantidade, qtd: { gt: 0 } },
      })
      expect(saldos).toMatchObject([{ condicao: 'SEMINOVA', qtd: 2 }])
    })
  })

  describe('a condição não melhora sem restauração', () => {
    it.each([
      ['SEMINOVA', 'NOVA'],
      ['USADA', 'SEMINOVA'],
      ['DESGASTADA', 'USADA'],
      ['INSERVIVEL', 'DESGASTADA'],
    ] as const)('mudança de %s para %s é recusada', async (de, para) => {
      const id = await novaUnidade(de)
      await expect(
        op('MUDANCA_CONDICAO', id, { condicaoPara: para }, 'Teste de melhora'),
      ).rejects.toMatchObject({
        codigo: 'CONFLITO',
        detalhes: [{ path: 'condicaoPara' }],
      })
      expect((await lida(id)).condicao).toBe(de)
    })

    it('piorar é permitido, com motivo', async () => {
      const id = await novaUnidade('SEMINOVA')
      await op('MUDANCA_CONDICAO', id, { condicaoPara: 'INSERVIVEL' }, 'Rasgou na lateral')
      expect((await lida(id)).condicao).toBe('INSERVIVEL')
    })

    it('mudança que muda a condição sem motivo (ou com motivo em branco) é 400', async () => {
      const id = await novaUnidade('USADA')
      for (const motivo of [null, '   ']) {
        await expect(
          op('MUDANCA_CONDICAO', id, { condicaoPara: 'DESGASTADA' }, motivo),
        ).rejects.toMatchObject({
          codigo: 'VALIDACAO',
          detalhes: [{ path: 'motivo' }],
        })
      }
      expect((await lida(id)).condicao).toBe('USADA')
    })

    it('restauração melhora com justificativa, e nunca até nova', async () => {
      const id = await novaUnidade('DESGASTADA')
      await op('RESTAURACAO', id, { condicaoPara: 'USADA' }, 'Reparo completo')
      expect((await lida(id)).condicao).toBe('USADA')
      await op('RESTAURACAO', id, { condicaoPara: 'SEMINOVA' }, 'Lavagem e tingimento')
      expect((await lida(id)).condicao).toBe('SEMINOVA')
    })

    it('restauração sem motivo é 400; para nova, para igual e para pior são 409', async () => {
      const id = await novaUnidade('USADA')
      await expect(op('RESTAURACAO', id, { condicaoPara: 'SEMINOVA' }, null)).rejects.toMatchObject(
        {
          codigo: 'VALIDACAO',
          detalhes: [{ path: 'motivo' }],
        },
      )
      for (const para of ['NOVA', 'USADA', 'DESGASTADA'] as const) {
        await expect(
          op('RESTAURACAO', id, { condicaoPara: para }, 'Tentativa'),
        ).rejects.toMatchObject({
          codigo: 'CONFLITO',
          detalhes: [{ path: 'condicaoPara' }],
        })
      }
      expect((await lida(id)).condicao).toBe('USADA')
    })

    it('em saldo, a condição mantida não existe', async () => {
      await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 1 })
      await expect(
        mover(app, c.usuarioId, {
          tipo: 'MUDANCA_CONDICAO',
          unidades: [],
          saldos: [
            {
              varianteId: c.quantidade,
              condicao: 'NOVA',
              statusDe: 'DISPONIVEL',
              localDeId: c.salaA,
              qtd: 1,
            },
          ],
          parametros: { condicaoPara: 'NOVA' },
          motivo: null,
          fotoIds: [],
        }),
      ).rejects.toMatchObject({ codigo: 'CONFLITO', detalhes: [{ path: 'condicaoPara' }] })
    })
  })

  describe('reavaliação por limiar de usos', () => {
    async function ateOsUsos(id: string, usos: number) {
      for (let i = 0; i < usos; i += 1) await saiEVolta(id)
    }

    it('condição mantida tira a peça da fila sem mudar a condição, e não exige motivo', async () => {
      const id = await novaUnidade('SEMINOVA')
      await ateOsUsos(id, 10)
      let u = await lida(id)
      expect(u.usos).toBe(10)
      expect(limiarPendente(u.usos, u.usosNaUltimaAvaliacao, [10, 25])).toBe(10)

      await op('MUDANCA_CONDICAO', id, { condicaoPara: 'SEMINOVA' }, null)
      u = await lida(id)
      expect(u).toMatchObject({ condicao: 'SEMINOVA', usos: 10, usosNaUltimaAvaliacao: 10 })
      expect(limiarPendente(u.usos, u.usosNaUltimaAvaliacao, [10, 25])).toBeNull()

      const livro = await prisma().movimento.findFirstOrThrow({
        where: { unidadeId: id, tipo: 'MUDANCA_CONDICAO' },
      })
      expect(livro).toMatchObject({
        condicaoDe: 'SEMINOVA',
        condicaoPara: 'SEMINOVA',
        motivo: null,
      })
    })

    it('mudar a condição também grava a avaliação; restaurar também', async () => {
      const id = await novaUnidade('USADA')
      await ateOsUsos(id, 10)
      await op('MUDANCA_CONDICAO', id, { condicaoPara: 'DESGASTADA' }, 'Reavaliada')
      expect((await lida(id)).usosNaUltimaAvaliacao).toBe(10)
      await ateOsUsos(id, 2)
      await op('ENVIO_MANUTENCAO', id, {}, 'Conserto')
      await op('RESTAURACAO', id, { condicaoPara: 'USADA' }, 'Reparada')
      expect(await lida(id)).toMatchObject({ usos: 12, usosNaUltimaAvaliacao: 12 })
    })

    it('peça NOVA nunca é nova com uso: o primeiro retorno já a troca', async () => {
      const id = await novaUnidade('NOVA')
      await saiEVolta(id)
      const u = await lida(id)
      expect(u.condicao).not.toBe('NOVA')
      expect(u.usos).toBe(1)
    })
  })
})
