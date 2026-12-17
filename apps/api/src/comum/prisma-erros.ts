import { Prisma } from '../generated/prisma/client'

/** Violação de unicidade (P2002). */
export function ehUnicidade(erro: unknown): boolean {
  return erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002'
}
