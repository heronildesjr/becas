import type { NestExpressApplication } from '@nestjs/platform-express'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  condicoesParaMudanca,
  condicoesParaRestauracao,
  tiposPossiveis,
  type Condicao,
  type EstadoPeca,
  type ParametrosMovimento,
  type StatusUnidade,
  type TipoMovimento,
  type TipoMovimentoManual,
} from '@becas/shared'
import { AlmoxarifadoService } from '../src/almoxarifado/almoxarifado.service'
import {
  verificarConsistencia,
  verificarConsistenciaEmFoto,
} from '../src/almoxarifado/consistencia'
import { PrismaService } from '../src/prisma/prisma.service'
import { criarCenario, darEntrada, mover, type Cenario } from './almoxarifado-util'
import { criarApp } from './helpers'

class Desfazer extends Error {}

describe('almoxarifado: consistência movimentos x projeção', () => {
  let app: NestExpressApplication
  let c: Cenario
  const prisma = () => app.get(PrismaService)
  const verificar = () => verificarConsistencia(prisma())

  beforeAll(async () => {
    app = await criarApp()
  })
  afterAll(async () => {
    await app.close()
  })
  beforeEach(async () => {
    c = await criarCenario(app)
  })

  const unidadeOp = (
    tipo: TipoMovimentoManual,
    id: string,
    parametros: ParametrosMovimento = {},
    motivo: string | null = 'Motivo de teste',
  ) =>
    mover(app, c.usuarioId, { tipo, unidades: [id], saldos: [], parametros, motivo, fotoIds: [] })

  const saldoOp = (
    tipo: TipoMovimentoManual,
    alvo: {
      condicao: Condicao
      statusDe: 'DISPONIVEL' | 'EM_USO' | 'HIGIENIZACAO' | 'MANUTENCAO'
      qtd: number
    },
    parametros: ParametrosMovimento = {},
  ) =>
    mover(app, c.usuarioId, {
      tipo,
      unidades: [],
      saldos: [
        {
          varianteId: c.quantidade,
          condicao: alvo.condicao,
          statusDe: alvo.statusDe,
          localDeId: alvo.statusDe === 'DISPONIVEL' ? c.salaA : null,
          qtd: alvo.qtd,
        },
      ],
      parametros,
      motivo: 'Motivo de teste',
      fotoIds: [],
    })

  it('cenário guiado: uma unidade e um saldo passam por todos os tipos e ficam consistentes a cada passo', async () => {
    expect(await verificar()).toEqual({ ok: true, divergencias: [] })
    const entrada = await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 1 })
    const id = entrada.unidadesCriadas[0]?.id ?? ''
    await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 6 })
    const ajuste = (comando: Parameters<AlmoxarifadoService['movimentar']>[0]) =>
      app
        .get(AlmoxarifadoService)
        .movimentar(comando, { usuarioId: c.usuarioId, origemRef: 'contagem:9' })

    const passos: (() => Promise<unknown>)[] = [
      () => unidadeOp('SAIDA', id, { destino: 'SEPARADA' }),
      () => unidadeOp('RETORNO', id, { destino: 'DISPONIVEL', localParaId: c.salaB }),
      () => unidadeOp('TRANSFERENCIA_LOCAL', id, { localParaId: c.salaA }),
      () => unidadeOp('SAIDA', id, { destino: 'EM_USO' }),
      () => unidadeOp('RETORNO', id, { destino: 'HIGIENIZACAO' }),
      () => unidadeOp('RETORNO_HIGIENIZACAO', id, { localParaId: c.salaB }),
      () => unidadeOp('ENVIO_HIGIENIZACAO', id),
      () => unidadeOp('ENVIO_MANUTENCAO', id),
      () => unidadeOp('MUDANCA_CONDICAO', id, { condicaoPara: 'USADA' }),
      () => unidadeOp('RESTAURACAO', id, { condicaoPara: 'SEMINOVA' }),
      () => unidadeOp('RETORNO_MANUTENCAO', id, { localParaId: c.salaA }),
      () => unidadeOp('SAIDA', id, { destino: 'EM_USO' }),
      () => unidadeOp('EXTRAVIO', id),
      () =>
        ajuste({
          tipo: 'AJUSTE_INVENTARIO',
          faltas: { unidades: [], saldos: [] },
          sobras: { unidades: [{ unidadeId: id, localParaId: c.salaB }], saldos: [] },
        }),
      () =>
        ajuste({
          tipo: 'AJUSTE_INVENTARIO',
          faltas: { unidades: [id], saldos: [] },
          sobras: { unidades: [], saldos: [] },
        }),
      () =>
        mover(app, c.usuarioId, {
          tipo: 'BAIXA',
          unidades: [id],
          saldos: [],
          motivoBaixa: 'EXTRAVIO',
          motivo: null,
          fotoIds: [],
        }),
      // saldo
      () =>
        saldoOp(
          'SAIDA',
          { condicao: 'NOVA', statusDe: 'DISPONIVEL', qtd: 4 },
          { destino: 'EM_USO' },
        ),
      () =>
        saldoOp(
          'RETORNO',
          { condicao: 'NOVA', statusDe: 'EM_USO', qtd: 2 },
          { destino: 'HIGIENIZACAO' },
        ),
      () =>
        saldoOp(
          'RETORNO',
          { condicao: 'NOVA', statusDe: 'EM_USO', qtd: 1 },
          { destino: 'DISPONIVEL', localParaId: c.salaB },
        ),
      () =>
        saldoOp(
          'RETORNO_HIGIENIZACAO',
          { condicao: 'SEMINOVA', statusDe: 'HIGIENIZACAO', qtd: 1 },
          { localParaId: c.salaA },
        ),
      () =>
        saldoOp(
          'TRANSFERENCIA_LOCAL',
          { condicao: 'SEMINOVA', statusDe: 'DISPONIVEL', qtd: 1 },
          { localParaId: c.salaB },
        ),
      () => saldoOp('ENVIO_HIGIENIZACAO', { condicao: 'NOVA', statusDe: 'DISPONIVEL', qtd: 1 }),
      () => saldoOp('ENVIO_MANUTENCAO', { condicao: 'NOVA', statusDe: 'HIGIENIZACAO', qtd: 1 }),
      () =>
        saldoOp(
          'RETORNO_MANUTENCAO',
          { condicao: 'NOVA', statusDe: 'MANUTENCAO', qtd: 1 },
          { localParaId: c.salaA },
        ),
      () =>
        saldoOp(
          'MUDANCA_CONDICAO',
          { condicao: 'NOVA', statusDe: 'DISPONIVEL', qtd: 1 },
          { condicaoPara: 'USADA' },
        ),
      () =>
        saldoOp(
          'RESTAURACAO',
          { condicao: 'USADA', statusDe: 'DISPONIVEL', qtd: 1 },
          { condicaoPara: 'SEMINOVA' },
        ),
      () => saldoOp('EXTRAVIO', { condicao: 'SEMINOVA', statusDe: 'HIGIENIZACAO', qtd: 1 }),
      () =>
        ajuste({
          tipo: 'AJUSTE_INVENTARIO',
          faltas: {
            unidades: [],
            saldos: [
              {
                varianteId: c.quantidade,
                condicao: 'NOVA',
                statusDe: 'DISPONIVEL' as const,
                localDeId: c.salaA,
                qtd: 1,
              },
            ],
          },
          sobras: {
            unidades: [],
            saldos: [{ varianteId: c.quantidade, condicao: 'USADA', localParaId: c.salaB, qtd: 2 }],
          },
        }),
      () =>
        mover(app, c.usuarioId, {
          tipo: 'BAIXA',
          unidades: [],
          saldos: [
            {
              varianteId: c.quantidade,
              condicao: 'USADA',
              statusDe: 'DISPONIVEL' as const,
              localDeId: c.salaB,
              qtd: 1,
            },
          ],
          motivoBaixa: 'DESGASTE',
          motivo: null,
          fotoIds: [],
        }),
    ]
    for (const [i, passo] of passos.entries()) {
      await passo()
      const r = await verificar()
      expect(r, `depois do passo ${i + 1}`).toEqual({ ok: true, divergencias: [] })
    }
  })

  it('a conferência em foto única (RepeatableRead, somente leitura) fecha igual', async () => {
    await darEntrada(app, c, { varianteId: c.unitaria, localId: c.salaA, qtd: 2 })
    expect(await verificarConsistenciaEmFoto(prisma())).toEqual({ ok: true, divergencias: [] })
  })

  describe('adulteração por SQL cru: a verificação acusa exatamente o campo adulterado', () => {
    /** Adultera dentro de uma transação, confere e desfaz: nada fica no banco. */
    async function adulterar(
      sql: (tx: Pick<PrismaService, '$executeRawUnsafe'>) => Promise<unknown>,
    ) {
      let achado: Awaited<ReturnType<typeof verificarConsistencia>> | null = null
      await prisma()
        .$transaction(async (tx) => {
          await sql(tx)
          achado = await verificarConsistencia(tx)
          throw new Desfazer()
        })
        .catch((erro: unknown) => {
          if (!(erro instanceof Desfazer)) throw erro
        })
      if (achado === null) throw new Error('a verificação não rodou')
      return achado as Awaited<ReturnType<typeof verificarConsistencia>>
    }

    let codigo: string
    beforeEach(async () => {
      const entrada = await darEntrada(app, c, {
        varianteId: c.unitaria,
        localId: c.salaA,
        qtd: 1,
        condicao: 'USADA',
      })
      codigo = entrada.unidadesCriadas[0]?.codigo ?? ''
      await darEntrada(app, c, { varianteId: c.quantidade, localId: c.salaA, qtd: 5 })
      await saldoOp(
        'SAIDA',
        { condicao: 'NOVA', statusDe: 'DISPONIVEL', qtd: 2 },
        { destino: 'EM_USO' },
      )
    })

    it('sem adulteração, está verde', async () => {
      expect(await verificar()).toEqual({ ok: true, divergencias: [] })
    })

    it('unidade.status', async () => {
      const r = await adulterar((tx) =>
        tx.$executeRawUnsafe(`UPDATE unidade SET status = 'SEPARADA'`),
      )
      expect(r.ok).toBe(false)
      expect(r.divergencias).toEqual([
        {
          alvo: `unidade ${codigo}`,
          campo: 'status',
          projecao: 'SEPARADA',
          reconstruido: 'DISPONIVEL',
        },
      ])
    })

    it('unidade.usos', async () => {
      const r = await adulterar((tx) => tx.$executeRawUnsafe(`UPDATE unidade SET usos = 3`))
      expect(r.divergencias).toEqual([
        { alvo: `unidade ${codigo}`, campo: 'usos', projecao: 3, reconstruido: 0 },
      ])
    })

    it('unidade.condicao', async () => {
      const r = await adulterar((tx) =>
        tx.$executeRawUnsafe(`UPDATE unidade SET condicao = 'DESGASTADA'`),
      )
      expect(r.divergencias).toEqual([
        {
          alvo: `unidade ${codigo}`,
          campo: 'condicao',
          projecao: 'DESGASTADA',
          reconstruido: 'USADA',
        },
      ])
    })

    it('unidade.local_id', async () => {
      const r = await adulterar((tx) =>
        tx.$executeRawUnsafe(`UPDATE unidade SET local_id = '${c.salaB}'`),
      )
      expect(r.divergencias).toEqual([
        { alvo: `unidade ${codigo}`, campo: 'localId', projecao: c.salaB, reconstruido: c.salaA },
      ])
    })

    it('saldo.qtd', async () => {
      const r = await adulterar((tx) => tx.$executeRawUnsafe(`UPDATE saldo SET qtd = qtd + 1`))
      expect(r.divergencias).toEqual([
        {
          alvo: `saldo ${c.quantidade}|NOVA|${c.salaA}`,
          campo: 'qtd',
          projecao: 4,
          reconstruido: 3,
        },
      ])
    })

    it('saldo_fora.qtd', async () => {
      const r = await adulterar((tx) => tx.$executeRawUnsafe(`UPDATE saldo_fora SET qtd = qtd - 1`))
      expect(r.divergencias).toEqual([
        {
          alvo: `saldo_fora ${c.quantidade}|NOVA|EM_USO`,
          campo: 'qtd',
          projecao: 1,
          reconstruido: 2,
        },
      ])
    })

    it('saldo com quantidade sem movimento que a explique', async () => {
      const r = await adulterar((tx) =>
        tx.$executeRawUnsafe(
          `INSERT INTO saldo (variante_id, condicao, local_id, qtd, atualizado_em) VALUES ('${c.quantidade}', 'USADA', '${c.salaB}', 2, now())`,
        ),
      )
      expect(r.divergencias).toEqual([
        {
          alvo: `saldo ${c.quantidade}|USADA|${c.salaB}`,
          campo: 'qtd',
          projecao: 2,
          reconstruido: 0,
        },
      ])
    })

    it('unidade sem movimento', async () => {
      const r = await adulterar((tx) =>
        tx.$executeRawUnsafe(
          `INSERT INTO unidade (id, codigo, variante_id, condicao, status, local_id, adquirida_em, atualizado_em)
           VALUES (gen_random_uuid(), 'SEM-HISTORIA', '${c.unitaria}', 'NOVA', 'DISPONIVEL', '${c.salaA}', '2026-01-01', now())`,
        ),
      )
      expect(r.divergencias).toEqual([
        {
          alvo: 'unidade SEM-HISTORIA',
          campo: 'historia',
          projecao: null,
          reconstruido: 'Unidade sem movimentos',
        },
      ])
    })

    it('movimento que a tabela de transições não aceita acusa o campo regra', async () => {
      const r = await adulterar((tx) =>
        tx.$executeRawUnsafe(
          `UPDATE movimento SET tipo = 'TRANSFERENCIA_LOCAL' WHERE tipo = 'SAIDA' AND unidade_id IS NULL`,
        ),
      )
      expect(r.ok).toBe(false)
      expect(r.divergencias.map((d) => d.campo)).toEqual(['regra'])
      expect(r.divergencias[0]?.projecao).toBe('TRANSFERENCIA_LOCAL')
    })

    it('movimento de outra variante que a da unidade acusa varianteId', async () => {
      const r = await adulterar((tx) =>
        tx.$executeRawUnsafe(
          `UPDATE movimento SET variante_id = '${c.quantidadeB}' WHERE tipo = 'ENTRADA_COMPRA' AND unidade_id IS NOT NULL`,
        ),
      )
      expect(r.ok).toBe(false)
      expect(r.divergencias.map((d) => d.campo)).toContain('varianteId')
    })

    it('movimento que o livro não explica (origem diferente do estado anterior)', async () => {
      const r = await adulterar((tx) =>
        tx.$executeRawUnsafe(
          `UPDATE movimento SET local_para_id = '${c.salaB}' WHERE tipo = 'ENTRADA_COMPRA' AND unidade_id IS NOT NULL`,
        ),
      )
      expect(r.ok).toBe(false)
      expect(r.divergencias.map((d) => d.campo)).toEqual(['localId'])
    })
  })

  it('cenário sorteado com semente fixa: 300 operações válidas e a projeção fecha com o livro', async () => {
    const SEMENTE = 20_261_217
    // gerador mulberry32: o mesmo resultado em toda execução
    let estado = SEMENTE
    const sorteio = () => {
      estado = (estado + 0x6d2b79f5) | 0
      let t = Math.imul(estado ^ (estado >>> 15), 1 | estado)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    const escolher = <T>(lista: readonly T[]): T => {
      const item = lista[Math.floor(sorteio() * lista.length)]
      if (item === undefined) throw new Error(`lista vazia (semente ${SEMENTE})`)
      return item
    }

    const entradaU = await darEntrada(app, c, {
      varianteId: c.unitaria,
      localId: c.salaA,
      qtd: 20,
      condicao: 'NOVA',
    })
    const ids = entradaU.unidadesCriadas.map((u) => u.id)
    await darEntrada(app, c, {
      varianteId: c.quantidade,
      localId: c.salaA,
      qtd: 30,
      condicao: 'NOVA',
    })
    await darEntrada(app, c, {
      varianteId: c.quantidade,
      localId: c.salaB,
      qtd: 20,
      condicao: 'USADA',
    })
    await darEntrada(app, c, {
      varianteId: c.quantidadeB,
      localId: c.salaA,
      qtd: 30,
      condicao: 'SEMINOVA',
    })
    await darEntrada(app, c, {
      varianteId: c.quantidadeB,
      localId: c.salaB,
      qtd: 20,
      condicao: 'NOVA',
    })
    await darEntrada(app, c, {
      varianteId: c.quantidade,
      localId: c.salaB,
      qtd: 10,
      condicao: 'DESGASTADA',
    })

    const locais = [c.salaA, c.salaB]
    /** Parâmetros que tornam o tipo válido para o estado, ou `null` se não se aplica. */
    const sortearParametros = (
      tipo: TipoMovimento,
      estado_: EstadoPeca,
      unitario: boolean,
    ): ParametrosMovimento | null => {
      switch (tipo) {
        case 'SAIDA': {
          const destinos =
            estado_.status === 'DISPONIVEL' && unitario
              ? (['SEPARADA', 'EM_USO'] as const)
              : (['EM_USO'] as const)
          return { destino: escolher(destinos) }
        }
        case 'RETORNO':
          return estado_.status === 'EM_USO' && sorteio() < 0.5
            ? { destino: 'HIGIENIZACAO' }
            : { destino: 'DISPONIVEL', localParaId: escolher(locais) }
        case 'TRANSFERENCIA_LOCAL':
          return { localParaId: locais.find((l) => l !== estado_.localId) ?? c.salaA }
        case 'RETORNO_HIGIENIZACAO':
        case 'RETORNO_MANUTENCAO':
          return { localParaId: escolher(locais) }
        case 'MUDANCA_CONDICAO':
          return {
            condicaoPara: escolher(
              condicoesParaMudanca(estado_.condicao, unitario ? 'UNITARIO' : 'QUANTIDADE'),
            ),
          }
        case 'RESTAURACAO':
          return { condicaoPara: escolher(condicoesParaRestauracao(estado_.condicao)) }
        case 'ENVIO_HIGIENIZACAO':
        case 'ENVIO_MANUTENCAO':
        case 'EXTRAVIO':
          return {}
        default:
          return null
      }
    }
    const TIPOS_SORTEADOS = [
      'SAIDA',
      'RETORNO',
      'TRANSFERENCIA_LOCAL',
      'MUDANCA_CONDICAO',
      'RESTAURACAO',
      'ENVIO_HIGIENIZACAO',
      'RETORNO_HIGIENIZACAO',
      'ENVIO_MANUTENCAO',
      'RETORNO_MANUTENCAO',
      'EXTRAVIO',
    ] as const satisfies readonly TipoMovimentoManual[]
    const ehManual = (tipo: TipoMovimento): tipo is TipoMovimentoManual =>
      (TIPOS_SORTEADOS as readonly TipoMovimento[]).includes(tipo)

    let aplicadas = 0
    for (let passo = 1; aplicadas < 300; passo += 1) {
      if (passo > 3000)
        throw new Error(`não houve operações válidas o bastante (semente ${SEMENTE})`)
      const contexto = `passo ${passo}, semente ${SEMENTE}`
      if (sorteio() < 0.5) {
        const id = escolher(ids)
        const u = await prisma().unidade.findUniqueOrThrow({ where: { id } })
        const estadoU: EstadoPeca = { condicao: u.condicao, status: u.status, localId: u.localId }
        const tipos = tiposPossiveis(estadoU, 'UNITARIO').filter(ehManual)
        if (tipos.length === 0) continue
        const tipo = escolher(tipos)
        const parametros = sortearParametros(tipo, estadoU, true)
        if (parametros === null) continue
        await unidadeOp(tipo, id, parametros, 'Motivo sorteado').catch((erro: unknown) => {
          throw new Error(`${contexto}: ${tipo} em unidade falhou: ${String(erro)}`, {
            cause: erro,
          })
        })
      } else {
        const [saldos, fora] = await Promise.all([
          prisma().saldo.findMany({ where: { qtd: { gt: 0 } } }),
          prisma().saldoFora.findMany({ where: { qtd: { gt: 0 } } }),
        ])
        const baldes: {
          varianteId: string
          condicao: Condicao
          statusDe: StatusUnidade
          localId: string | null
          qtd: number
        }[] = [
          ...saldos.map((s) => ({
            varianteId: s.varianteId,
            condicao: s.condicao,
            statusDe: 'DISPONIVEL' as const,
            localId: s.localId,
            qtd: s.qtd,
          })),
          ...fora.map((s) => ({
            varianteId: s.varianteId,
            condicao: s.condicao,
            statusDe: s.status,
            localId: null,
            qtd: s.qtd,
          })),
        ]
        if (baldes.length === 0) continue
        const balde = escolher(baldes)
        const estadoQ: EstadoPeca = {
          condicao: balde.condicao,
          status: balde.statusDe,
          localId: balde.localId,
        }
        const tipos = tiposPossiveis(estadoQ, 'QUANTIDADE').filter(ehManual)
        if (tipos.length === 0) continue
        const tipo = escolher(tipos)
        const parametros = sortearParametros(tipo, estadoQ, false)
        if (parametros === null) continue
        const qtd = 1 + Math.floor(sorteio() * Math.min(balde.qtd, 3))
        await mover(app, c.usuarioId, {
          tipo,
          unidades: [],
          saldos: [
            {
              varianteId: balde.varianteId,
              condicao: balde.condicao,
              statusDe: balde.statusDe as 'DISPONIVEL' | 'EM_USO' | 'HIGIENIZACAO' | 'MANUTENCAO',
              localDeId: balde.localId,
              qtd,
            },
          ],
          parametros,
          motivo: 'Motivo sorteado',
          fotoIds: [],
        }).catch((erro: unknown) => {
          throw new Error(`${contexto}: ${tipo} em saldo falhou: ${String(erro)}`, { cause: erro })
        })
      }
      aplicadas += 1
    }
    const r = await verificar()
    expect(r, `semente ${SEMENTE}`).toEqual({ ok: true, divergencias: [] })
    expect(await prisma().movimento.count()).toBeGreaterThanOrEqual(300)
  }, 180_000)
})
