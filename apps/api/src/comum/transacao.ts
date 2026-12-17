import { Prisma } from '../generated/prisma/client'
import type { PrismaService } from '../prisma/prisma.service'
import { conflito } from './erro-api'

/**
 * Com o adapter do pg (Prisma 7), a falha de serialização do Postgres (40001) pode chegar como
 * `DriverAdapterError` com `cause.kind = 'TransactionWriteConflict'`, e não como P2034.
 * A checagem é estrutural: o pacote do adapter não é dependência direta.
 */
export function ehConflitoDeSerializacao(erro: unknown): boolean {
  if (erro instanceof Prisma.PrismaClientKnownRequestError) return erro.code === 'P2034'
  if (!(erro instanceof Error) || erro.name !== 'DriverAdapterError') return false
  const causa: unknown = erro.cause
  if (typeof causa !== 'object' || causa === null) return false
  const { kind, originalCode } = causa as { kind?: unknown; originalCode?: unknown }
  return kind === 'TransactionWriteConflict' || originalCode === '40001'
}

/**
 * Executa a operação em transação Serializable. O perdedor de uma corrida (P2034) recebe 409
 * e tenta de novo.
 */
export async function transacionarSerializavel<T>(
  prisma: Pick<PrismaService, '$transaction'>,
  operacao: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  try {
    return await prisma.$transaction(operacao, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    })
  } catch (erro) {
    if (ehConflitoDeSerializacao(erro)) {
      throw conflito('Outra alteração aconteceu ao mesmo tempo. Tente de novo.')
    }
    throw erro
  }
}
