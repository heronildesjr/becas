import { Prisma } from '../generated/prisma/client'
import type { PrismaService } from '../prisma/prisma.service'
import { conflito } from './erro-api'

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
    if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2034') {
      throw conflito('Outra alteração aconteceu ao mesmo tempo. Tente de novo.')
    }
    throw erro
  }
}
