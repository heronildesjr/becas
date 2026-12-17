import { randomUUID } from 'node:crypto'
import { PrismaPg } from '@prisma/adapter-pg'
import { Client } from 'pg'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { verificarConsistencia } from '../src/almoxarifado/consistencia'
import { PrismaClient } from '../src/generated/prisma/client'

// SQL cru, sem passar pelo service: confere a rede de segurança do banco (migration 0007).
// Cada caso roda numa transação desfeita no fim: nada fica no banco, e a consistência do estoque
// (verificada em outros arquivos) não vê linhas de preparação.

type Valor = string | number | boolean | null | string[]

// Tipos das colunas que precisam de cast explícito no INSERT.
const CASTS: Record<string, string> = {
  condicao: '::condicao',
  condicao_de: '::condicao',
  condicao_para: '::condicao',
  status: '::status_unidade',
  status_de: '::status_unidade',
  status_para: '::status_unidade',
  tipo: '::tipo_movimento',
  motivo_baixa: '::motivo_baixa',
  tipo_local: '::tipo_local',
  tipo_lote: '::tipo_lote',
}

describe('checks do almoxarifado no banco', () => {
  let db: Client
  let prisma: PrismaClient
  let ids: {
    variante: string
    usuario: string
    local: string
    outroLocal: string
    loteItem: string
  }

  beforeAll(async () => {
    db = new Client({ connectionString: process.env.DATABASE_URL })
    await db.connect()
    prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
    })
  })
  afterAll(async () => {
    await db.end()
    await prisma.$disconnect()
  })

  async function inserir(
    tabela: string,
    linha: Record<string, Valor>,
    casts: Record<string, string> = CASTS,
  ): Promise<void> {
    const colunas = Object.keys(linha)
    const marcas = colunas.map((c, i) => `$${i + 1}${casts[c] ?? ''}`)
    await db.query(
      `INSERT INTO "${tabela}" (${colunas.map((c) => `"${c}"`).join(', ')}) VALUES (${marcas.join(', ')})`,
      colunas.map((c) => linha[c] ?? null),
    )
  }

  beforeEach(async () => {
    await db.query('BEGIN')
    const grade = randomUUID()
    const tamanho = randomUUID()
    const tipo = randomUUID()
    const modelo = randomUUID()
    ids = {
      variante: randomUUID(),
      usuario: randomUUID(),
      local: randomUUID(),
      outroLocal: randomUUID(),
      loteItem: randomUUID(),
    }
    const lote = randomUUID()
    await db.query(
      `INSERT INTO grade (id, nome, nome_chave, atualizado_em) VALUES ($1, 'G', 'g', now())`,
      [grade],
    )
    await db.query(
      `INSERT INTO tamanho (id, grade_id, rotulo, rotulo_chave, ordem) VALUES ($1, $2, 'M', 'm', 0)`,
      [tamanho, grade],
    )
    await db.query(
      `INSERT INTO tipo_peca (id, nome, nome_chave, rastreio, grade_id, condicao_min_locacao, atualizado_em)
       VALUES ($1, 'T', 't', 'UNITARIO', $2, 'USADA', now())`,
      [tipo, grade],
    )
    await db.query(
      `INSERT INTO modelo (id, tipo_peca_id, nome, nome_chave, atualizado_em) VALUES ($1, $2, 'M', 'm', now())`,
      [modelo, tipo],
    )
    await db.query(
      `INSERT INTO variante (id, modelo_id, tamanho_id, cor, cor_chave, atualizado_em) VALUES ($1, $2, $3, 'Preta', 'preta', now())`,
      [ids.variante, modelo, tamanho],
    )
    await db.query(
      `INSERT INTO usuario (id, nome, email, senha_hash, papel, atualizado_em) VALUES ($1, 'U', 'u@exemplo.local', 'x', 'ADMIN', now())`,
      [ids.usuario],
    )
    for (const [id, chave] of [
      [ids.local, 'sala a'],
      [ids.outroLocal, 'sala b'],
    ] as const) {
      await db.query(
        `INSERT INTO local (id, nome, nome_chave, tipo, atualizado_em) VALUES ($1, $2, $2, 'SALA', now())`,
        [id, chave],
      )
    }
    await db.query(
      `INSERT INTO lote_entrada (id, tipo, data, criado_por_id) VALUES ($1, 'COMPRA', '2026-01-01', $2)`,
      [lote, ids.usuario],
    )
    await db.query(
      `INSERT INTO lote_item (id, lote_id, ordem, variante_id, condicao, local_id, qtd)
       VALUES ($1, $2, 0, $3, 'NOVA', $4, 1)`,
      [ids.loteItem, lote, ids.variante, ids.local],
    )
  })
  afterEach(async () => {
    await db.query('ROLLBACK')
    // tudo foi desfeito: o estoque continua batendo com o livro
    expect(await verificarConsistencia(prisma)).toEqual({ ok: true, divergencias: [] })
  })

  const unidadeBase = (): Record<string, Valor> => ({
    id: randomUUID(),
    codigo: 'AC-0001',
    variante_id: ids.variante,
    condicao: 'USADA',
    status: 'DISPONIVEL',
    local_id: ids.local,
    usos: 3,
    usos_na_ultima_avaliacao: 0,
    custo: 1000,
    adquirida_em: '2026-01-01',
  })
  const inserirUnidade = (sobrescritas: Record<string, Valor> = {}) => {
    const linha = { ...unidadeBase(), ...sobrescritas }
    return inserir('unidade', { ...linha, atualizado_em: new Date().toISOString() })
  }

  /** Movimento de transferência válida entre locais: a base das variações. */
  const movimentoBase = (): Record<string, Valor> => ({
    id: randomUUID(),
    operacao_id: randomUUID(),
    tipo: 'TRANSFERENCIA_LOCAL',
    variante_id: ids.variante,
    qtd: 1,
    condicao_de: 'USADA',
    condicao_para: 'USADA',
    status_de: 'DISPONIVEL',
    status_para: 'DISPONIVEL',
    local_de_id: ids.local,
    local_para_id: ids.outroLocal,
    usuario_id: ids.usuario,
  })
  const inserirMovimento = (sobrescritas: Record<string, Valor> = {}) =>
    inserir('movimento', { ...movimentoBase(), ...sobrescritas })

  it('aceita as linhas válidas usadas como base dos casos', async () => {
    await inserirUnidade()
    await inserirMovimento()
    await inserirMovimento({
      tipo: 'ENTRADA_COMPRA',
      condicao_de: null,
      status_de: null,
      local_de_id: null,
      condicao_para: 'NOVA',
      lote_item_id: ids.loteItem,
    })
  })

  describe('saldo e saldo_fora', () => {
    it('saldo_qtd_nao_negativa', async () => {
      await inserir('saldo', {
        variante_id: ids.variante,
        condicao: 'USADA',
        local_id: ids.local,
        qtd: 2,
        atualizado_em: new Date().toISOString(),
      })
      await expect(db.query('UPDATE saldo SET qtd = -1')).rejects.toThrow(/saldo_qtd_nao_negativa/)
    })

    it('saldo_fora_qtd_nao_negativa', async () => {
      await expect(
        inserir('saldo_fora', {
          variante_id: ids.variante,
          condicao: 'USADA',
          status: 'EM_USO',
          qtd: -1,
          atualizado_em: new Date().toISOString(),
        }),
      ).rejects.toThrow(/saldo_fora_qtd_nao_negativa/)
    })

    it('saldo_fora_status', async () => {
      await expect(
        inserir('saldo_fora', {
          variante_id: ids.variante,
          condicao: 'USADA',
          status: 'DISPONIVEL',
          qtd: 1,
          atualizado_em: new Date().toISOString(),
        }),
      ).rejects.toThrow(/saldo_fora_status/)
    })
  })

  describe('unidade', () => {
    it.each(['ab-1', 'AC 0412', 'A', '-AC-1', 'AC-0412-ABCDEFGHIJKLMNOP'])(
      'unidade_codigo_formato (%s)',
      async (codigo) => {
        await expect(inserirUnidade({ codigo })).rejects.toThrow(/unidade_codigo_formato/)
      },
    )

    it('unidade_usos: negativo e avaliação acima dos usos', async () => {
      await expect(inserirUnidade({ usos: -1, usos_na_ultima_avaliacao: 0 })).rejects.toThrow(
        /unidade_usos/,
      )
    })

    it('unidade_usos: última avaliação maior que os usos', async () => {
      await expect(inserirUnidade({ usos: 2, usos_na_ultima_avaliacao: 3 })).rejects.toThrow(
        /unidade_usos/,
      )
    })

    it('unidade_custo', async () => {
      await expect(inserirUnidade({ custo: -1 })).rejects.toThrow(/unidade_custo/)
    })

    it('unidade_local_por_status: disponível sem local', async () => {
      await expect(inserirUnidade({ local_id: null })).rejects.toThrow(/unidade_local_por_status/)
    })

    it('unidade_local_por_status: em uso com local', async () => {
      await expect(inserirUnidade({ status: 'EM_USO' })).rejects.toThrow(/unidade_local_por_status/)
    })

    it('unidade_nova_sem_uso', async () => {
      await expect(inserirUnidade({ condicao: 'NOVA', usos: 1 })).rejects.toThrow(
        /unidade_nova_sem_uso/,
      )
    })
  })

  describe('movimento', () => {
    it('movimento_qtd: zero', async () => {
      await expect(inserirMovimento({ qtd: 0 })).rejects.toThrow(/movimento_qtd/)
    })

    it('movimento_qtd: unidade com mais de uma peça', async () => {
      const unidade = unidadeBase()
      await inserir('unidade', { ...unidade, atualizado_em: new Date().toISOString() })
      await expect(inserirMovimento({ unidade_id: unidade.id as string, qtd: 2 })).rejects.toThrow(
        /movimento_qtd/,
      )
    })

    it('movimento_origem_inteira', async () => {
      await expect(inserirMovimento({ condicao_de: null })).rejects.toThrow(
        /movimento_origem_inteira/,
      )
    })

    it('movimento_sem_origem', async () => {
      await expect(
        inserirMovimento({ condicao_de: null, status_de: null, local_de_id: null }),
      ).rejects.toThrow(/movimento_sem_origem/)
    })

    it('movimento_entrada: com origem', async () => {
      await expect(
        inserirMovimento({ tipo: 'ENTRADA_COMPRA', lote_item_id: ids.loteItem }),
      ).rejects.toThrow(/movimento_entrada/)
    })

    it('movimento_entrada: sem item de lote', async () => {
      await expect(
        inserirMovimento({
          tipo: 'ENTRADA_LEGADO',
          condicao_de: null,
          status_de: null,
          local_de_id: null,
        }),
      ).rejects.toThrow(/movimento_entrada/)
    })

    it('movimento_entrada: destino diferente de disponível', async () => {
      await expect(
        inserirMovimento({
          tipo: 'ENTRADA_COMPRA',
          condicao_de: null,
          status_de: null,
          local_de_id: null,
          status_para: 'EM_USO',
          local_para_id: null,
          lote_item_id: ids.loteItem,
        }),
      ).rejects.toThrow(/movimento_entrada/)
    })

    it('movimento_local_de: origem disponível sem local', async () => {
      await expect(inserirMovimento({ local_de_id: null })).rejects.toThrow(/movimento_local_de/)
    })

    it('movimento_local_de: origem em uso com local', async () => {
      await expect(
        inserirMovimento({
          tipo: 'RETORNO',
          status_de: 'EM_USO',
          status_para: 'HIGIENIZACAO',
          local_para_id: null,
        }),
      ).rejects.toThrow(/movimento_local_de/)
    })

    it('movimento_local_para: destino disponível sem local', async () => {
      await expect(inserirMovimento({ local_para_id: null })).rejects.toThrow(
        /movimento_local_para/,
      )
    })

    it('movimento_local_para: destino em uso com local', async () => {
      await expect(inserirMovimento({ tipo: 'SAIDA', status_para: 'EM_USO' })).rejects.toThrow(
        /movimento_local_para/,
      )
    })

    it('movimento_condicao_so_piora', async () => {
      await expect(
        inserirMovimento({
          tipo: 'MUDANCA_CONDICAO',
          condicao_de: 'USADA',
          condicao_para: 'SEMINOVA',
          local_para_id: ids.local,
          motivo: 'melhorou?',
        }),
      ).rejects.toThrow(/movimento_condicao_so_piora/)
    })

    it('movimento_restauracao: para a mesma condição', async () => {
      await expect(
        inserirMovimento({
          tipo: 'RESTAURACAO',
          condicao_de: 'USADA',
          condicao_para: 'USADA',
          local_para_id: ids.local,
          motivo: 'reparo',
        }),
      ).rejects.toThrow(/movimento_restauracao/)
    })

    // Restaurar para nova também fere movimento_nova_so_de_nova; o Postgres acusa uma das duas.
    it('movimento_restauracao: para nova', async () => {
      await expect(
        inserirMovimento({
          tipo: 'RESTAURACAO',
          condicao_de: 'DESGASTADA',
          condicao_para: 'NOVA',
          local_para_id: ids.local,
          motivo: 'reparo',
        }),
      ).rejects.toThrow(/movimento_(restauracao|nova_so_de_nova)/)
    })

    it('movimento_nova_so_de_nova', async () => {
      await expect(
        inserirMovimento({
          tipo: 'RESTAURACAO',
          condicao_de: 'INSERVIVEL',
          condicao_para: 'NOVA',
          local_para_id: ids.local,
          motivo: 'reparo',
        }),
      ).rejects.toThrow(/movimento_(nova_so_de_nova|restauracao)/)
    })

    it('movimento_baixa: motivo de baixa em outro tipo', async () => {
      await expect(inserirMovimento({ motivo_baixa: 'AVARIA' })).rejects.toThrow(/movimento_baixa/)
    })

    it('movimento_baixa: baixa sem motivo de baixa', async () => {
      await expect(
        inserirMovimento({ tipo: 'BAIXA', status_para: 'BAIXADA', local_para_id: null }),
      ).rejects.toThrow(/movimento_baixa/)
    })

    it('movimento_baixa: baixa que não leva a baixada', async () => {
      await expect(inserirMovimento({ tipo: 'BAIXA', motivo_baixa: 'AVARIA' })).rejects.toThrow(
        /movimento_baixa/,
      )
    })

    it.each(['RESTAURACAO', 'EXTRAVIO', 'ENVIO_MANUTENCAO'])(
      'movimento_motivo: %s sem texto',
      async (tipo) => {
        const extras: Record<string, Record<string, Valor>> = {
          RESTAURACAO: { condicao_para: 'SEMINOVA' },
          EXTRAVIO: {
            status_de: 'EM_USO',
            status_para: 'EXTRAVIADA',
            local_de_id: null,
            local_para_id: null,
          },
          ENVIO_MANUTENCAO: { status_para: 'MANUTENCAO', local_para_id: null },
        }
        await expect(
          inserirMovimento({ tipo, motivo: '   ', ...(extras[tipo] ?? {}) }),
        ).rejects.toThrow(/movimento_motivo/)
      },
    )

    it('movimento_mudanca_com_motivo', async () => {
      await expect(
        inserirMovimento({
          tipo: 'MUDANCA_CONDICAO',
          condicao_para: 'DESGASTADA',
          local_para_id: ids.local,
          motivo: null,
        }),
      ).rejects.toThrow(/movimento_mudanca_com_motivo/)
    })

    it('movimento_ajuste_com_origem', async () => {
      await expect(
        inserirMovimento({
          tipo: 'AJUSTE_INVENTARIO',
          status_para: 'EXTRAVIADA',
          local_para_id: null,
          origem_ref: ' ',
        }),
      ).rejects.toThrow(/movimento_ajuste_com_origem/)
    })
  })

  describe('lote_item e lote_entrada', () => {
    const loteItem = (sobrescritas: Record<string, Valor>) =>
      inserir('lote_item', {
        id: randomUUID(),
        lote_id: null,
        ordem: 1,
        variante_id: ids.variante,
        condicao: 'NOVA',
        local_id: ids.local,
        qtd: 1,
        ...sobrescritas,
      })

    async function loteExistente(): Promise<string> {
      const { rows } = await db.query<{ lote_id: string }>('SELECT lote_id FROM lote_item LIMIT 1')
      const id = rows[0]?.lote_id
      if (!id) throw new Error('lote de preparação ausente')
      return id
    }

    it.each([0, 5001])('lote_item_qtd (%i)', async (qtd) => {
      await expect(loteItem({ lote_id: await loteExistente(), qtd })).rejects.toThrow(
        /lote_item_qtd/,
      )
    })

    it('lote_item_custo', async () => {
      await expect(loteItem({ lote_id: await loteExistente(), custo_unit: -5 })).rejects.toThrow(
        /lote_item_custo/,
      )
    })

    it('lote_item_ordem', async () => {
      await expect(loteItem({ lote_id: await loteExistente(), ordem: -1 })).rejects.toThrow(
        /lote_item_ordem/,
      )
    })

    it.each(['ABC', 'g'.repeat(64), 'A'.repeat(64)])('lote_entrada_hash (%s)', async (hash) => {
      await expect(
        inserir(
          'lote_entrada',
          {
            id: randomUUID(),
            tipo: 'LEGADO',
            data: '2026-01-01',
            importacao_hash: hash,
            criado_por_id: ids.usuario,
          },
          { ...CASTS, tipo: '::tipo_lote' },
        ),
      ).rejects.toThrow(/lote_entrada_hash/)
    })
  })

  describe('local e fornecedor', () => {
    const local = (sobrescritas: Record<string, Valor>) =>
      inserir(
        'local',
        {
          id: randomUUID(),
          nome: 'X',
          nome_chave: 'x',
          tipo: 'SALA',
          atualizado_em: new Date().toISOString(),
          ...sobrescritas,
        },
        { ...CASTS, tipo: '::tipo_local' },
      )

    it.each(['', 'Maiuscula'])('local_nome_chave (%s)', async (chave) => {
      await expect(local({ nome_chave: chave })).rejects.toThrow(/local_nome_chave/)
    })

    it('local_pai_diferente', async () => {
      const id = randomUUID()
      await expect(local({ id, pai_id: id })).rejects.toThrow(/local_pai_diferente/)
    })

    it.each(['', 'Maiuscula'])('fornecedor_nome_chave (%s)', async (chave) => {
      await expect(
        inserir('fornecedor', {
          id: randomUUID(),
          nome: 'F',
          nome_chave: chave,
          atualizado_em: new Date().toISOString(),
        }),
      ).rejects.toThrow(/fornecedor_nome_chave/)
    })
  })

  describe('arquivo e movimento_foto', () => {
    const arquivo = (sobrescritas: Record<string, Valor>) =>
      inserir('arquivo', {
        id: randomUUID(),
        chave: randomUUID(),
        tipo_mime: 'image/jpeg',
        tamanho_bytes: 1000,
        sha256: 'a'.repeat(64),
        criado_por_id: ids.usuario,
        ...sobrescritas,
      })

    it.each([0, 2097153])('arquivo_tamanho (%i)', async (tamanho) => {
      await expect(arquivo({ tamanho_bytes: tamanho })).rejects.toThrow(/arquivo_tamanho/)
    })

    it('arquivo_tipo', async () => {
      await expect(arquivo({ tipo_mime: 'application/pdf' })).rejects.toThrow(/arquivo_tipo/)
    })

    it('arquivo_sha256', async () => {
      await expect(arquivo({ sha256: 'xyz' })).rejects.toThrow(/arquivo_sha256/)
    })

    it('movimento_foto_ordem', async () => {
      const movimentoId = randomUUID()
      const arquivoId = randomUUID()
      await inserirMovimento({ id: movimentoId })
      await arquivo({ id: arquivoId })
      await expect(
        inserir('movimento_foto', { movimento_id: movimentoId, arquivo_id: arquivoId, ordem: 3 }),
      ).rejects.toThrow(/movimento_foto_ordem/)
    })
  })
})
