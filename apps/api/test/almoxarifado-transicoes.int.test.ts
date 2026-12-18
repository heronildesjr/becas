import type { NestExpressApplication } from '@nestjs/platform-express'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  TIPOS_MOVIMENTO_MANUAL,
  tiposPossiveis,
  type EstadoPeca,
  type ParametrosMovimento,
  type StatusUnidade,
  type TipoMovimento,
} from '@becas/shared'
import { PrismaService } from '../src/prisma/prisma.service'
import {
  conferirConsistencia,
  criarCenario,
  darEntrada,
  mover,
  type Cenario,
} from './almoxarifado-util'
import { criarApp } from './helpers'

const TIPOS_DA_MATRIZ = [...TIPOS_MOVIMENTO_MANUAL, 'BAIXA'] as const
type TipoDaMatriz = (typeof TIPOS_DA_MATRIZ)[number]

describe('almoxarifado: transições', () => {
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

  /** Parâmetros válidos do tipo para uma peça no estado dado (a peça está em USADA). */
  function parametros(
    tipo: TipoDaMatriz,
    status: StatusUnidade,
    porQuantidade: boolean,
  ): ParametrosMovimento {
    switch (tipo) {
      case 'SAIDA':
        return { destino: status === 'DISPONIVEL' && !porQuantidade ? 'SEPARADA' : 'EM_USO' }
      case 'RETORNO':
        return status === 'EM_USO'
          ? { destino: 'HIGIENIZACAO' }
          : { destino: 'DISPONIVEL', localParaId: c.salaB }
      case 'TRANSFERENCIA_LOCAL':
      case 'RETORNO_HIGIENIZACAO':
      case 'RETORNO_MANUTENCAO':
        return { localParaId: c.salaB }
      case 'MUDANCA_CONDICAO':
        return { condicaoPara: 'DESGASTADA' }
      case 'RESTAURACAO':
        return { condicaoPara: 'SEMINOVA' }
      case 'BAIXA':
        return { motivoBaixa: status === 'EXTRAVIADA' ? 'EXTRAVIO' : 'AVARIA' }
      default:
        return {}
    }
  }

  async function operar(
    tipo: TipoDaMatriz,
    status: StatusUnidade,
    alvo:
      | { unidades: string[] }
      | {
          saldo: {
            condicao: 'USADA'
            statusDe: 'DISPONIVEL' | 'EM_USO' | 'HIGIENIZACAO' | 'MANUTENCAO'
          }
        },
    variante?: string,
  ) {
    const unidades = 'unidades' in alvo ? alvo.unidades : []
    const saldos =
      'saldo' in alvo
        ? [
            {
              varianteId: variante ?? c.quantidade,
              condicao: alvo.saldo.condicao,
              statusDe: alvo.saldo.statusDe,
              localDeId: alvo.saldo.statusDe === 'DISPONIVEL' ? c.salaA : null,
              qtd: 1,
            },
          ]
        : []
    const motivo = 'Motivo de teste'
    const params = parametros(tipo, status, 'saldo' in alvo)
    if (tipo === 'BAIXA') {
      return mover(app, c.usuarioId, {
        tipo,
        unidades,
        saldos,
        motivoBaixa: params.motivoBaixa ?? 'AVARIA',
        motivo: null,
        fotoIds: [],
      })
    }
    return mover(app, c.usuarioId, {
      tipo,
      unidades,
      saldos,
      parametros: params,
      motivo,
      fotoIds: [],
    })
  }

  /** Leva uma unidade nova (USADA) até o status pedido, só por movimentos válidos. */
  async function unidadeEm(status: StatusUnidade): Promise<string> {
    const entrada = await darEntrada(app, c, {
      varianteId: c.unitaria,
      localId: c.salaA,
      qtd: 1,
      condicao: 'USADA',
    })
    const id = entrada.unidadesCriadas[0]?.id ?? ''
    const passo = (tipo: TipoMovimento, params: ParametrosMovimento = {}) =>
      mover(app, c.usuarioId, {
        tipo: tipo as (typeof TIPOS_MOVIMENTO_MANUAL)[number],
        unidades: [id],
        saldos: [],
        parametros: params,
        motivo: 'preparo do teste',
        fotoIds: [],
      })
    switch (status) {
      case 'SEPARADA':
        await passo('SAIDA', { destino: 'SEPARADA' })
        break
      case 'EM_USO':
        await passo('SAIDA', { destino: 'EM_USO' })
        break
      case 'HIGIENIZACAO':
        await passo('ENVIO_HIGIENIZACAO')
        break
      case 'MANUTENCAO':
        await passo('ENVIO_MANUTENCAO')
        break
      case 'EXTRAVIADA':
        await passo('SAIDA', { destino: 'EM_USO' })
        await passo('EXTRAVIO')
        break
      case 'BAIXADA':
        await mover(app, c.usuarioId, {
          tipo: 'BAIXA',
          unidades: [id],
          saldos: [],
          motivoBaixa: 'AVARIA',
          motivo: null,
          fotoIds: [],
        })
        break
      case 'DISPONIVEL':
        break
    }
    return id
  }

  const STATUS_DE_UNIDADE: StatusUnidade[] = [
    'DISPONIVEL',
    'SEPARADA',
    'EM_USO',
    'HIGIENIZACAO',
    'MANUTENCAO',
    'EXTRAVIADA',
    'BAIXADA',
  ]

  it('unidade: toda transição fora da tabela dá 409 e as da tabela passam (14 tipos x 7 status)', async () => {
    for (const status of STATUS_DE_UNIDADE) {
      for (const tipo of TIPOS_DA_MATRIZ) {
        const id = await unidadeEm(status)
        const gravada = await prisma().unidade.findUniqueOrThrow({ where: { id } })
        expect(gravada.status).toBe(status)
        const estado: EstadoPeca = { condicao: 'USADA', status, localId: gravada.localId }
        const aceita = tiposPossiveis(estado, 'UNITARIO').includes(tipo)
        const resultado = await operar(tipo, status, { unidades: [id] }).then(
          () => 'ok' as const,
          (erro: unknown) => erro,
        )
        const rotulo = `${tipo} a partir de ${status}`
        if (aceita) expect(resultado, rotulo).toBe('ok')
        else {
          expect(resultado, rotulo).toMatchObject({
            codigo: 'CONFLITO',
            detalhes: [{ path: 'unidades.0' }],
          })
        }
      }
    }
  }, 120_000)

  it('unidade baixada é terminal: nenhum tipo a tira do estado', async () => {
    const id = await unidadeEm('BAIXADA')
    for (const tipo of TIPOS_DA_MATRIZ) {
      await expect(operar(tipo, 'BAIXADA', { unidades: [id] }), tipo).rejects.toMatchObject({
        codigo: 'CONFLITO',
      })
    }
    expect((await prisma().unidade.findUniqueOrThrow({ where: { id } })).status).toBe('BAIXADA')
  })

  it('a mensagem diz o que a peça aceita', async () => {
    const entrada = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 1 })
    const u = entrada.unidadesCriadas[0]
    await mover(app, c.usuarioId, {
      tipo: 'SAIDA',
      unidades: [u?.id ?? ''],
      saldos: [],
      parametros: { destino: 'EM_USO' },
      motivo: null,
      fotoIds: [],
    })
    await expect(
      mover(app, c.usuarioId, {
        tipo: 'TRANSFERENCIA_LOCAL',
        unidades: [u?.id ?? ''],
        saldos: [],
        parametros: { localParaId: c.salaB },
        motivo: null,
        fotoIds: [],
      }),
    ).rejects.toMatchObject({
      detalhes: [
        { message: `${u?.codigo} está Em uso: só pode retornar ou ser dada como extraviada.` },
      ],
    })
  })

  it('saldo: toda transição fora da tabela dá 409 e as da tabela passam (14 tipos x 4 status)', async () => {
    const STATUS_DE_SALDO = ['DISPONIVEL', 'EM_USO', 'HIGIENIZACAO', 'MANUTENCAO'] as const
    for (const status of STATUS_DE_SALDO) {
      for (const tipo of TIPOS_DA_MATRIZ) {
        // uma peça nova no balde de origem, para a quantidade nunca ser o problema
        await darEntrada(app, c, {
          varianteId: c.quantidade,
          localId: c.salaA,
          qtd: 1,
          condicao: 'USADA',
        })
        const preparo = (tipoPreparo: 'SAIDA' | 'ENVIO_HIGIENIZACAO' | 'ENVIO_MANUTENCAO') =>
          mover(app, c.usuarioId, {
            tipo: tipoPreparo,
            unidades: [],
            saldos: [
              {
                varianteId: c.quantidade,
                condicao: 'USADA',
                statusDe: 'DISPONIVEL',
                localDeId: c.salaA,
                qtd: 1,
              },
            ],
            parametros: tipoPreparo === 'SAIDA' ? { destino: 'EM_USO' } : {},
            motivo: 'preparo',
            fotoIds: [],
          })
        if (status === 'EM_USO') await preparo('SAIDA')
        if (status === 'HIGIENIZACAO') await preparo('ENVIO_HIGIENIZACAO')
        if (status === 'MANUTENCAO') await preparo('ENVIO_MANUTENCAO')

        const estado: EstadoPeca = {
          condicao: 'USADA',
          status,
          localId: status === 'DISPONIVEL' ? c.salaA : null,
        }
        const aceita = tiposPossiveis(estado, 'QUANTIDADE').includes(tipo)
        const resultado = await operar(tipo, status, {
          saldo: { condicao: 'USADA', statusDe: status },
        }).then(
          () => 'ok' as const,
          (erro: unknown) => erro,
        )
        const rotulo = `${tipo} a partir de ${status}`
        if (aceita) expect(resultado, rotulo).toBe('ok')
        else expect(resultado, rotulo).toMatchObject({ codigo: 'CONFLITO' })
      }
    }
  }, 120_000)

  it('SEPARADA não existe em saldo: a saída vai direto a EM_USO', async () => {
    await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 2 })
    await expect(
      mover(app, c.usuarioId, {
        tipo: 'SAIDA',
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
        parametros: { destino: 'SEPARADA' },
        motivo: null,
        fotoIds: [],
      }),
    ).rejects.toMatchObject({ codigo: 'CONFLITO', detalhes: [{ path: 'saldos.0' }] })
  })

  it('unidade em variante por quantidade e saldo em variante unitária são 400', async () => {
    const entradaQ = await darEntrada(app, c, {
      varianteId: c.quantidade,
      localId: c.salaA,
      qtd: 1,
    })
    expect(entradaQ.unidadesCriadas).toEqual([])
    await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 1 })

    // um id de unidade que não é de uma variante por quantidade não existe; usa uma unidade unitária
    // contra o saldo, e uma variante por quantidade contra "unidade"
    await expect(
      mover(app, c.usuarioId, {
        tipo: 'SAIDA',
        unidades: [],
        saldos: [
          {
            varianteId: c.unitaria,
            condicao: 'NOVA',
            statusDe: 'DISPONIVEL',
            localDeId: c.salaA,
            qtd: 1,
          },
        ],
        parametros: { destino: 'EM_USO' },
        motivo: null,
        fotoIds: [],
      }),
    ).rejects.toMatchObject({ codigo: 'VALIDACAO', detalhes: [{ path: 'saldos.0' }] })

    // forja uma unidade em variante por quantidade só para provar que o motor recusa (a CHECK não cobre)
    const forjada = await prisma().unidade.create({
      data: {
        codigo: 'FORJADA-1',
        varianteId: c.quantidade,
        condicao: 'NOVA',
        status: 'DISPONIVEL',
        localId: c.salaA,
        adquiridaEm: new Date('2026-01-01T00:00:00.000Z'),
      },
    })
    await expect(
      mover(app, c.usuarioId, {
        tipo: 'SAIDA',
        unidades: [forjada.id],
        saldos: [],
        parametros: { destino: 'EM_USO' },
        motivo: null,
        fotoIds: [],
      }),
    ).rejects.toMatchObject({ codigo: 'VALIDACAO', detalhes: [{ path: 'unidades.0' }] })
    await prisma().unidade.delete({ where: { id: forjada.id } })
  })

  it('havendo 400 e 409 na mesma chamada, vence o 400 e a resposta traz os dois', async () => {
    const entrada = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 2 })
    const [a, b] = entrada.unidadesCriadas
    await mover(app, c.usuarioId, {
      tipo: 'SAIDA',
      unidades: [a?.id ?? ''],
      saldos: [],
      parametros: { destino: 'EM_USO' },
      motivo: null,
      fotoIds: [],
    })
    const erro = await mover(app, c.usuarioId, {
      tipo: 'TRANSFERENCIA_LOCAL',
      unidades: [a?.id ?? '', b?.id ?? '', '019a0000-0000-7000-8000-000000000000'],
      saldos: [],
      parametros: { localParaId: c.salaB },
      motivo: null,
      fotoIds: [],
    }).then(
      () => null,
      (e: unknown) => e,
    )
    expect(erro).toMatchObject({ codigo: 'VALIDACAO' })
    expect((erro as { detalhes: { path: string }[] }).detalhes.map((d) => d.path)).toEqual([
      'unidades.0',
      'unidades.2',
    ])
  })
})
