import { Client } from 'pg'
import { afterAll, beforeAll, beforeEach } from 'vitest'

// Limpa as tabelas antes de cada teste. Usa conexão própria, fora do Nest.
let cliente: Client

beforeAll(async () => {
  cliente = new Client({ connectionString: process.env.DATABASE_URL })
  await cliente.connect()
})

beforeEach(async () => {
  await cliente.query(
    'TRUNCATE usuario, sessao_equipe, kit_item, kit, variante, modelo, tipo_peca, tamanho, grade CASCADE',
  )
})

afterAll(async () => {
  await cliente.end()
})
