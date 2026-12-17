import { randomBytes } from 'node:crypto'

/** UUID versão 7 (RFC 9562): 48 bits de milissegundos, versão, variante e o resto aleatório. */
export function uuidV7(agora: number = Date.now()): string {
  const bytes = randomBytes(16)
  bytes.writeUIntBE(agora, 0, 6)
  bytes.writeUInt8((bytes.readUInt8(6) & 0x0f) | 0x70, 6)
  bytes.writeUInt8((bytes.readUInt8(8) & 0x3f) | 0x80, 8)
  const hex = bytes.toString('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}
