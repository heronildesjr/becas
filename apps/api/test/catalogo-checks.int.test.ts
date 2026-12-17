import { randomUUID } from 'node:crypto'
import { Client } from 'pg'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

// SQL cru, sem passar pelo service: confere a rede de segurança do banco (migrations 0004 e 0005).
describe('checks do catálogo no banco', () => {
  let db: Client
  let gradeId: string

  beforeAll(async () => {
    db = new Client({ connectionString: process.env.DATABASE_URL })
    await db.connect()
  })
  afterAll(async () => {
    await db.end()
  })
  beforeEach(async () => {
    gradeId = randomUUID()
    await db.query(
      `INSERT INTO grade (id, nome, nome_chave, atualizado_em) VALUES ($1, 'G', 'g', now())`,
      [gradeId],
    )
  })

  async function inserirTipo(
    sobrescritas: {
      rastreio?: string
      limiares?: number[]
      condicao?: string
      prep?: number
      nomeChave?: string
    } = {},
  ): Promise<void> {
    await db.query(
      `INSERT INTO tipo_peca
         (id, nome, nome_chave, rastreio, grade_id, condicao_min_locacao,
          limiares_reavaliacao, prep_dias, atualizado_em)
       VALUES ($1, 'T', $2, $3::rastreio, $4, $5::condicao, $6::int[], $7, now())`,
      [
        randomUUID(),
        sobrescritas.nomeChave ?? randomUUID(),
        sobrescritas.rastreio ?? 'UNITARIO',
        gradeId,
        sobrescritas.condicao ?? 'USADA',
        sobrescritas.limiares ?? [],
        sobrescritas.prep ?? 1,
      ],
    )
  }

  it.each([
    ['{25,10}', [25, 10]],
    ['{10,10}', [10, 10]],
    ['{0}', [0]],
    ['{10,NULL}', [10, null]],
    ['6 valores', [1, 2, 3, 4, 5, 6]],
  ])('rejeita limiares %s', async (_nome, limiares) => {
    await expect(inserirTipo({ limiares: limiares as number[] })).rejects.toThrow(
      /tipo_peca_limiares_validos/,
    )
  })

  it.each([
    ['vazio', []],
    ['{10,25}', [10, 25]],
    ['5 valores', [1, 2, 3, 4, 5]],
  ])('aceita limiares %s', async (_nome, limiares) => {
    await expect(inserirTipo({ limiares })).resolves.toBeUndefined()
  })

  it('rejeita QUANTIDADE com limiares', async () => {
    await expect(inserirTipo({ rastreio: 'QUANTIDADE', limiares: [10] })).rejects.toThrow(
      /tipo_peca_limiares_so_unitario/,
    )
  })

  it('aceita QUANTIDADE sem limiares', async () => {
    await expect(inserirTipo({ rastreio: 'QUANTIDADE' })).resolves.toBeUndefined()
  })

  it('rejeita INSERVIVEL como condição mínima de locação', async () => {
    await expect(inserirTipo({ condicao: 'INSERVIVEL' })).rejects.toThrow(
      /tipo_peca_condicao_min_apta/,
    )
  })

  it('rejeita prep_dias negativo', async () => {
    await expect(inserirTipo({ prep: -1 })).rejects.toThrow(/tipo_peca_prep_dias/)
  })

  it('rejeita chave de nome com maiúscula', async () => {
    await expect(inserirTipo({ nomeChave: 'Beca' })).rejects.toThrow(/tipo_peca_nome_chave/)
  })

  it('rejeita medida máxima menor que a mínima e aceita igual', async () => {
    const inserir = (min: number, max: number) =>
      db.query(
        `INSERT INTO tamanho (id, grade_id, rotulo, rotulo_chave, ordem, medida_min, medida_max)
         VALUES ($1, $2, 'P', 'p', 0, $3, $4)`,
        [randomUUID(), gradeId, min, max],
      )
    await expect(inserir(170, 160)).rejects.toThrow(/tamanho_medidas/)
    await expect(inserir(160, 160)).resolves.toBeDefined()
  })

  it('rejeita qtd = 0 no item de kit', async () => {
    const kitId = randomUUID()
    const tipoId = randomUUID()
    await db.query(
      `INSERT INTO kit (id, nome, nome_chave, atualizado_em) VALUES ($1, 'K', 'k', now())`,
      [kitId],
    )
    await db.query(
      `INSERT INTO tipo_peca (id, nome, nome_chave, rastreio, grade_id, atualizado_em)
       VALUES ($1, 'T', 't', 'UNITARIO', $2, now())`,
      [tipoId, gradeId],
    )
    const inserir = (qtd: number) =>
      db.query(
        `INSERT INTO kit_item (id, kit_id, ordem, tipo_peca_id, qtd) VALUES ($1, $2, 0, $3, $4)`,
        [randomUUID(), kitId, tipoId, qtd],
      )
    await expect(inserir(0)).rejects.toThrow(/kit_item_qtd/)
    await expect(inserir(1)).resolves.toBeDefined()
  })

  it('limita a qtd do item de kit a 20, como o shared (migration 0005)', async () => {
    const kitId = randomUUID()
    const tipoId = randomUUID()
    await db.query(
      `INSERT INTO kit (id, nome, nome_chave, atualizado_em) VALUES ($1, 'K', 'k', now())`,
      [kitId],
    )
    await db.query(
      `INSERT INTO tipo_peca (id, nome, nome_chave, rastreio, grade_id, atualizado_em)
       VALUES ($1, 'T', 't', 'UNITARIO', $2, now())`,
      [tipoId, gradeId],
    )
    const inserir = (ordem: number, qtd: number) =>
      db.query(
        `INSERT INTO kit_item (id, kit_id, ordem, tipo_peca_id, qtd) VALUES ($1, $2, $3, $4, $5)`,
        [randomUUID(), kitId, ordem, tipoId, qtd],
      )
    await expect(inserir(0, 21)).rejects.toThrow(/kit_item_qtd/)
    await expect(inserir(1, 20)).resolves.toBeDefined()
  })

  it('rejeita limiares nulos no tipo de peça (migration 0005)', async () => {
    await expect(
      db.query(
        `INSERT INTO tipo_peca
           (id, nome, nome_chave, rastreio, grade_id, limiares_reavaliacao, atualizado_em)
         VALUES ($1, 'T', 'nulo', 'UNITARIO', $2, NULL, now())`,
        [randomUUID(), gradeId],
      ),
    ).rejects.toThrow(/tipo_peca_limiares_nao_nulo/)
  })
})
