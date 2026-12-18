import { Prisma } from '../generated/prisma/client'

/** Violação de unicidade (P2002). */
export function ehUnicidade(erro: unknown): boolean {
  return erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002'
}

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null
}

function textos(valor: unknown): string[] {
  if (typeof valor === 'string') return [valor]
  return Array.isArray(valor) ? valor.filter((v): v is string => typeof v === 'string') : []
}

/**
 * Nomes que identificam a restrição violada num P2002: campos ou índice. Com o adapter do pg o
 * `meta.target` não vem; o índice (`lote_entrada_importacao_hash_key`) fica em
 * `meta.driverAdapterError.cause.constraint`.
 */
export function restricaoDaUnicidade(erro: unknown): string[] {
  if (!ehUnicidade(erro)) return []
  const meta: unknown = (erro as Prisma.PrismaClientKnownRequestError).meta
  if (!ehObjeto(meta)) return []
  const achados = textos(meta.target)
  const adapter = meta.driverAdapterError
  const causa = ehObjeto(adapter) ? adapter.cause : undefined
  const restricao = ehObjeto(causa) ? causa.constraint : undefined
  if (ehObjeto(restricao)) achados.push(...textos(restricao.index), ...textos(restricao.fields))
  return achados
}

/** Unicidade violada na coluna ou no índice citado (parte do nome basta, ex.: `importacao_hash`). */
export function ehUnicidadeEm(erro: unknown, parteDoNome: string): boolean {
  return restricaoDaUnicidade(erro).some((nome) => nome.includes(parteDoNome))
}
