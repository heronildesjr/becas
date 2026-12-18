import { describe, expect, it, vi } from 'vitest'
import { Prisma } from '../generated/prisma/client'
import type { PrismaService } from '../prisma/prisma.service'
import { ErroApi } from './erro-api'
import { ehConflitoDeSerializacao, transacionarSerializavel } from './transacao'

function erroDoAdapter(causa: unknown): Error {
  const erro = new Error('TransactionWriteConflict', { cause: causa })
  erro.name = 'DriverAdapterError'
  return erro
}

function erroConhecido(code: string, meta?: Record<string, unknown>) {
  return new Prisma.PrismaClientKnownRequestError('falha', {
    code,
    clientVersion: 'teste',
    ...(meta === undefined ? {} : { meta }),
  })
}

describe('ehConflitoDeSerializacao', () => {
  it('reconhece a falha de serialização vinda do adapter do pg', () => {
    expect(ehConflitoDeSerializacao(erroDoAdapter({ kind: 'TransactionWriteConflict' }))).toBe(true)
    expect(ehConflitoDeSerializacao(erroDoAdapter({ originalCode: '40001' }))).toBe(true)
  })

  it('reconhece o deadlock vindo do adapter', () => {
    expect(ehConflitoDeSerializacao(erroDoAdapter({ originalCode: '40P01' }))).toBe(true)
  })

  it('reconhece P2034', () => {
    expect(ehConflitoDeSerializacao(erroConhecido('P2034'))).toBe(true)
  })

  it('reconhece P2010 (consulta crua) com 40001 ou 40P01 em meta', () => {
    expect(ehConflitoDeSerializacao(erroConhecido('P2010', { code: '40001' }))).toBe(true)
    expect(ehConflitoDeSerializacao(erroConhecido('P2010', { code: '40P01' }))).toBe(true)
  })

  it('reconhece P2010 com o erro do adapter aninhado em meta', () => {
    const aninhado = { driverAdapterError: { cause: { originalCode: '40001' } } }
    expect(ehConflitoDeSerializacao(erroConhecido('P2010', aninhado))).toBe(true)
  })

  it('não confunde outros erros do adapter nem erros comuns', () => {
    expect(ehConflitoDeSerializacao(erroDoAdapter({ kind: 'UniqueConstraintViolation' }))).toBe(
      false,
    )
    expect(ehConflitoDeSerializacao(erroDoAdapter(undefined))).toBe(false)
    expect(ehConflitoDeSerializacao(erroConhecido('P2002'))).toBe(false)
    expect(ehConflitoDeSerializacao(erroConhecido('P2010', { code: '23505' }))).toBe(false)
    expect(ehConflitoDeSerializacao(erroConhecido('P2010'))).toBe(false)
    expect(ehConflitoDeSerializacao(erroConhecido('P2028'))).toBe(false)
    expect(ehConflitoDeSerializacao(new Error('x'))).toBe(false)
    expect(ehConflitoDeSerializacao('texto')).toBe(false)
  })
})

describe('transacionarSerializavel', () => {
  type Opcoes = { isolationLevel?: string; timeout?: number; maxWait?: number }

  /** Um $transaction falso: cada chamada devolve o próximo resultado da fila (valor ou erro). */
  function falso(resultados: unknown[]) {
    const chamadas: Opcoes[] = []
    let indice = 0
    const prisma = {
      $transaction: vi.fn((_op: unknown, opcoes: Opcoes) => {
        chamadas.push(opcoes)
        const proximo = resultados[Math.min(indice, resultados.length - 1)]
        indice += 1
        return proximo instanceof Error ? Promise.reject(proximo) : Promise.resolve(proximo)
      }),
    }
    return {
      prisma: prisma as unknown as Pick<PrismaService, '$transaction'>,
      chamadas,
      prisma_: prisma,
    }
  }
  const operacao = () => Promise.resolve('ok')

  it('com uma tentativa (padrão), o conflito vira 409 sem repetir', async () => {
    const { prisma, prisma_ } = falso([erroConhecido('P2034')])
    await expect(transacionarSerializavel(prisma, operacao)).rejects.toMatchObject({
      codigo: 'CONFLITO',
    })
    expect(prisma_.$transaction).toHaveBeenCalledTimes(1)
  })

  it('repete a operação inteira até dar certo', async () => {
    const { prisma, prisma_ } = falso([
      erroConhecido('P2034'),
      erroConhecido('P2010', { code: '40001' }),
      'feito',
    ])
    const esperar = vi.fn(() => Promise.resolve())
    const resultado = await transacionarSerializavel(prisma, operacao, { tentativas: 4, esperar })
    expect(resultado).toBe('feito')
    expect(prisma_.$transaction).toHaveBeenCalledTimes(3)
    expect(esperar).toHaveBeenCalledTimes(2)
    for (const [ms] of esperar.mock.calls as unknown as [number][]) {
      expect(ms).toBeGreaterThanOrEqual(20)
      expect(ms).toBeLessThanOrEqual(80)
    }
  })

  it('desiste depois de N tentativas com 409', async () => {
    const { prisma, prisma_ } = falso([erroDoAdapter({ originalCode: '40P01' })])
    const esperar = vi.fn(() => Promise.resolve())
    const falha = await transacionarSerializavel(prisma, operacao, { tentativas: 4, esperar }).then(
      () => null,
      (erro: unknown) => erro,
    )
    expect(falha).toBeInstanceOf(ErroApi)
    expect(falha).toMatchObject({ codigo: 'CONFLITO' })
    expect(prisma_.$transaction).toHaveBeenCalledTimes(4)
    expect(esperar).toHaveBeenCalledTimes(3)
  })

  it('tempo esgotado (P2028) vira o mesmo 409, sem nova tentativa', async () => {
    const { prisma, prisma_ } = falso([erroConhecido('P2028')])
    const falha = await transacionarSerializavel(prisma, operacao, { tentativas: 4 }).then(
      () => null,
      (erro: unknown) => erro,
    )
    expect(falha).toBeInstanceOf(ErroApi)
    expect(falha).toMatchObject({
      codigo: 'CONFLITO',
      message: 'Outra alteração aconteceu ao mesmo tempo. Tente de novo.',
    })
    expect(prisma_.$transaction).toHaveBeenCalledTimes(1)
  })

  it('não repete erros que não são de conflito', async () => {
    const { prisma, prisma_ } = falso([erroConhecido('P2002')])
    await expect(
      transacionarSerializavel(prisma, operacao, { tentativas: 4 }),
    ).rejects.toBeInstanceOf(Prisma.PrismaClientKnownRequestError)
    expect(prisma_.$transaction).toHaveBeenCalledTimes(1)
  })

  it('passa isolamento, timeout e espera máxima ao Prisma', async () => {
    const { prisma, chamadas } = falso(['ok'])
    await transacionarSerializavel(prisma, operacao, { timeoutMs: 30_000, esperaMaximaMs: 10_000 })
    expect(chamadas[0]).toMatchObject({
      isolationLevel: 'Serializable',
      timeout: 30_000,
      maxWait: 10_000,
    })
  })

  it('sem opções, não passa timeout nem espera máxima', async () => {
    const { prisma, chamadas } = falso(['ok'])
    await transacionarSerializavel(prisma, operacao)
    expect(chamadas[0]).toEqual({ isolationLevel: 'Serializable' })
  })
})
