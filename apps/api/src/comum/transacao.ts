import { Prisma } from '../generated/prisma/client'
import type { PrismaService } from '../prisma/prisma.service'
import { conflito } from './erro-api'

/** Códigos do Postgres que pedem nova tentativa: falha de serialização e deadlock. */
const CODIGOS_DE_CONFLITO = new Set(['40001', '40P01'])

const PROFUNDIDADE_MAXIMA = 4

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null
}

/**
 * Procura, de forma estrutural, um código de conflito do Postgres no erro do adapter ou no `meta`
 * de um erro do Prisma. O conflito pode vir em `code`, `originalCode`, `kind` ou aninhado em
 * `cause` e `driverAdapterError`, conforme o caminho (transação ou consulta crua).
 */
function contemConflito(valor: unknown, profundidade = 0): boolean {
  if (!ehObjeto(valor) || profundidade > PROFUNDIDADE_MAXIMA) return false
  const { code, originalCode, kind, cause, driverAdapterError } = valor
  if (typeof code === 'string' && CODIGOS_DE_CONFLITO.has(code)) return true
  if (typeof originalCode === 'string' && CODIGOS_DE_CONFLITO.has(originalCode)) return true
  if (kind === 'TransactionWriteConflict') return true
  return (
    contemConflito(cause, profundidade + 1) || contemConflito(driverAdapterError, profundidade + 1)
  )
}

/**
 * Com o adapter do pg (Prisma 7), a falha de serialização do Postgres (40001) pode chegar como
 * `DriverAdapterError` (transação), como P2034, ou embrulhada em P2010 (consulta crua, com o
 * código do Postgres em `meta`). O deadlock (40P01) é tratado do mesmo modo.
 * A checagem é estrutural: o pacote do adapter não é dependência direta.
 */
export function ehConflitoDeSerializacao(erro: unknown): boolean {
  if (erro instanceof Prisma.PrismaClientKnownRequestError) {
    if (erro.code === 'P2034') return true
    return erro.code === 'P2010' && contemConflito(erro.meta)
  }
  if (!(erro instanceof Error) || erro.name !== 'DriverAdapterError') return false
  return contemConflito(erro.cause)
}

function ehTempoEsgotado(erro: unknown): boolean {
  return erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2028'
}

export interface OpcoesTransacao {
  /** Total de execuções (a primeira mais as repetições). Padrão 1: sem nova tentativa. */
  tentativas?: number
  /** Tempo máximo de execução da transação, em ms. Padrão do Prisma: 5000. */
  timeoutMs?: number
  /** Tempo máximo de espera por uma conexão, em ms. Padrão do Prisma: 2000. */
  esperaMaximaMs?: number
  /** Espera entre tentativas (injetável nos testes). Padrão: 20 a 80 ms aleatórios. */
  esperar?: (ms: number) => Promise<void>
}

const ESPERA_MINIMA_MS = 20
const ESPERA_MAXIMA_MS = 80

function dormir(ms: number): Promise<void> {
  return new Promise((resolver) => setTimeout(resolver, ms))
}

const MENSAGEM_CONFLITO = 'Outra alteração aconteceu ao mesmo tempo. Tente de novo.'

/**
 * Executa a operação em transação Serializable. O perdedor de uma corrida refaz a operação inteira
 * (até `tentativas` execuções, com espera aleatória curta); esgotadas, recebe 409.
 * A operação passada não pode guardar estado nem causar efeito externo: ela roda de novo.
 */
export async function transacionarSerializavel<T>(
  prisma: Pick<PrismaService, '$transaction'>,
  operacao: (tx: Prisma.TransactionClient) => Promise<T>,
  opcoes: OpcoesTransacao = {},
): Promise<T> {
  const tentativas = Math.max(1, opcoes.tentativas ?? 1)
  const esperar = opcoes.esperar ?? dormir
  for (let tentativa = 1; ; tentativa += 1) {
    try {
      return await prisma.$transaction(operacao, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        ...(opcoes.timeoutMs === undefined ? {} : { timeout: opcoes.timeoutMs }),
        ...(opcoes.esperaMaximaMs === undefined ? {} : { maxWait: opcoes.esperaMaximaMs }),
      })
    } catch (erro) {
      // P2028: a transação passou do tempo (ou esperou conexão demais). Sem nova tentativa: refazer
      // uma operação lenta só a deixaria mais lenta; o usuário recebe o mesmo aviso de conflito.
      if (ehTempoEsgotado(erro)) throw conflito(MENSAGEM_CONFLITO)
      if (!ehConflitoDeSerializacao(erro)) throw erro
      if (tentativa >= tentativas) throw conflito(MENSAGEM_CONFLITO)
      await esperar(ESPERA_MINIMA_MS + Math.random() * (ESPERA_MAXIMA_MS - ESPERA_MINIMA_MS))
    }
  }
}
