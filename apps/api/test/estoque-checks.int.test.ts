import { randomUUID } from 'node:crypto'
import { PrismaPg } from '@prisma/adapter-pg'
import { Client } from 'pg'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { verificarConsistencia } from '../src/almoxarifado/consistencia'
import { PrismaClient } from '../src/generated/prisma/client'

// SQL cru, sem passar pelo service: confere a rede de segurança do banco (migrations 0010 e 0011).
// Cada caso roda numa transação desfeita no fim; uma violação por caso (a transação aborta nela).

type Valor = string | number | boolean | null

const CASTS: Record<string, string> = {
  condicao: '::condicao',
  status: '::status_contagem',
  origem: '::origem_item_contagem',
  situacao: '::situacao_item_contagem',
  regra_cor: '::regra_cor',
}

describe('checks do estoque no banco', () => {
  let db: Client
  let prisma: PrismaClient
  let ids: {
    variante: string
    tipo: string
    usuario: string
    local: string
    unidade: string
    contagem: string
    kit: string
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

  async function inserir(tabela: string, linha: Record<string, Valor>): Promise<void> {
    const colunas = Object.keys(linha)
    const marcas = colunas.map((c, i) => `$${i + 1}${CASTS[c] ?? ''}`)
    await db.query(
      `INSERT INTO "${tabela}" (${colunas.map((c) => `"${c}"`).join(', ')}) VALUES (${marcas.join(', ')})`,
      colunas.map((c) => linha[c] ?? null),
    )
  }

  beforeEach(async () => {
    await db.query('BEGIN')
    const grade = randomUUID()
    const tamanho = randomUUID()
    const modelo = randomUUID()
    ids = {
      variante: randomUUID(),
      tipo: randomUUID(),
      usuario: randomUUID(),
      local: randomUUID(),
      unidade: randomUUID(),
      contagem: randomUUID(),
      kit: randomUUID(),
    }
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
      [ids.tipo, grade],
    )
    await db.query(
      `INSERT INTO modelo (id, tipo_peca_id, nome, nome_chave, atualizado_em) VALUES ($1, $2, 'M', 'm', now())`,
      [modelo, ids.tipo],
    )
    await db.query(
      `INSERT INTO variante (id, modelo_id, tamanho_id, cor, cor_chave, atualizado_em) VALUES ($1, $2, $3, 'Preta', 'preta', now())`,
      [ids.variante, modelo, tamanho],
    )
    await db.query(
      `INSERT INTO usuario (id, nome, email, senha_hash, papel, atualizado_em) VALUES ($1, 'U', 'u@exemplo.local', 'x', 'ADMIN', now())`,
      [ids.usuario],
    )
    await db.query(
      `INSERT INTO local (id, nome, nome_chave, tipo, atualizado_em) VALUES ($1, 'sala a', 'sala a', 'SALA', now())`,
      [ids.local],
    )
    await db.query(
      `INSERT INTO kit (id, nome, nome_chave, atualizado_em) VALUES ($1, 'Kit', 'kit', now())`,
      [ids.kit],
    )
    // unidade só para a FK dos itens; sem movimento, mas a transação é desfeita antes da conferência
    await db.query(
      `INSERT INTO unidade (id, codigo, variante_id, condicao, status, local_id, adquirida_em, atualizado_em)
       VALUES ($1, 'AC-0001', $2, 'USADA', 'DISPONIVEL', $3, '2026-01-01', now())`,
      [ids.unidade, ids.variante, ids.local],
    )
    await inserir('contagem', contagemBase())
  })
  afterEach(async () => {
    await db.query('ROLLBACK')
    expect(await verificarConsistencia(prisma)).toEqual({ ok: true, divergencias: [] })
  })

  const contagemBase = (): Record<string, Valor> => ({
    id: ids.contagem,
    status: 'ABERTA',
    local_id: ids.local,
    tipo_peca_id: null,
    seq_abertura: 0,
    aberta_por_id: ids.usuario,
  })
  const outraContagem = (sobrescritas: Record<string, Valor>) =>
    inserir('contagem', { ...contagemBase(), id: randomUUID(), ...sobrescritas })

  const itemDeUnidade = (): Record<string, Valor> => ({
    id: randomUUID(),
    contagem_id: ids.contagem,
    origem: 'ESPERADO',
    variante_id: ids.variante,
    unidade_id: ids.unidade,
    condicao: 'USADA',
    local_id: ids.local,
    qtd_sistema: 1,
  })
  const itemDeBalde = (): Record<string, Valor> => ({
    id: randomUUID(),
    contagem_id: ids.contagem,
    origem: 'ESPERADO',
    variante_id: ids.variante,
    unidade_id: null,
    condicao: 'USADA',
    local_id: ids.local,
    qtd_sistema: 4,
  })
  const contado = (): Record<string, Valor> => ({
    local_contado_id: ids.local,
    qtd_contada: 1,
    seq_contagem: 0,
    contado_por_id: ids.usuario,
    contado_em: new Date().toISOString(),
  })
  const inserirItem = (base: Record<string, Valor>, sobrescritas: Record<string, Valor> = {}) =>
    inserir('contagem_item', { ...base, ...sobrescritas })

  it('aceita as linhas válidas usadas como base dos casos', async () => {
    await inserirItem(itemDeUnidade(), contado())
    await inserirItem(itemDeBalde())
    await outraContagem({
      status: 'APROVADA',
      encerrada_em: new Date().toISOString(),
      aprovada_por_id: ids.usuario,
      aprovada_em: new Date().toISOString(),
      operacao_ajuste_id: randomUUID(),
    })
    await outraContagem({
      status: 'CANCELADA',
      cancelada_por_id: ids.usuario,
      cancelada_em: new Date().toISOString(),
      motivo_cancelamento: 'Contagem aberta por engano',
    })
  })

  describe('variante e kit_item', () => {
    it('variante_estoque_minimo', async () => {
      await expect(
        db.query('UPDATE variante SET estoque_minimo = -1 WHERE id = $1', [ids.variante]),
      ).rejects.toThrow(/variante_estoque_minimo/)
    })

    it('variante_estoque_minimo acima do teto', async () => {
      await expect(
        db.query('UPDATE variante SET estoque_minimo = 100001 WHERE id = $1', [ids.variante]),
      ).rejects.toThrow(/variante_estoque_minimo/)
    })

    const itemDeKit = (sobrescritas: Record<string, Valor>) =>
      inserir('kit_item', {
        id: randomUUID(),
        kit_id: ids.kit,
        ordem: 0,
        tipo_peca_id: ids.tipo,
        qtd: 1,
        obrigatorio: true,
        regra_cor: 'FIXA',
        ...sobrescritas,
      })

    it('aceita cor fixa com a chave', async () => {
      await itemDeKit({ cor_fixa: 'Azul Royal', cor_fixa_chave: 'azul royal' })
    })

    it('kit_item_cor_fixa: cor fixa em item por turma', async () => {
      await expect(
        itemDeKit({ regra_cor: 'POR_TURMA', cor_fixa: 'Azul', cor_fixa_chave: 'azul' }),
      ).rejects.toThrow(/kit_item_cor_fixa/)
    })

    it('kit_item_cor_fixa_chave: cor sem chave', async () => {
      await expect(itemDeKit({ cor_fixa: 'Azul' })).rejects.toThrow(/kit_item_cor_fixa_chave/)
    })

    it('kit_item_cor_fixa_chave: chave com maiúscula', async () => {
      await expect(itemDeKit({ cor_fixa: 'Azul', cor_fixa_chave: 'Azul' })).rejects.toThrow(
        /kit_item_cor_fixa_chave/,
      )
    })

    it('kit_item_cor_fixa_chave: chave vazia', async () => {
      await expect(itemDeKit({ cor_fixa: 'Azul', cor_fixa_chave: '' })).rejects.toThrow(
        /kit_item_cor_fixa_chave/,
      )
    })
  })

  describe('contagem', () => {
    it('contagem_escopo', async () => {
      await expect(outraContagem({ local_id: null, tipo_peca_id: null })).rejects.toThrow(
        /contagem_escopo/,
      )
    })

    it('contagem_seq', async () => {
      await expect(outraContagem({ seq_abertura: -1 })).rejects.toThrow(/contagem_seq/)
    })

    it('contagem_aprovada: aprovada sem autor', async () => {
      await expect(
        outraContagem({
          status: 'APROVADA',
          encerrada_em: new Date().toISOString(),
          aprovada_em: new Date().toISOString(),
        }),
      ).rejects.toThrow(/contagem_aprovada/)
    })

    it('contagem_aprovada: autor da aprovação em contagem aberta', async () => {
      await expect(
        outraContagem({ aprovada_por_id: ids.usuario, aprovada_em: new Date().toISOString() }),
      ).rejects.toThrow(/contagem_aprovada/)
    })

    it('contagem_cancelada: sem motivo', async () => {
      await expect(
        outraContagem({
          status: 'CANCELADA',
          cancelada_por_id: ids.usuario,
          cancelada_em: new Date().toISOString(),
          motivo_cancelamento: '   ',
        }),
      ).rejects.toThrow(/contagem_cancelada/)
    })

    it('contagem_encerrada: em revisão sem data de encerramento', async () => {
      await expect(outraContagem({ status: 'EM_REVISAO' })).rejects.toThrow(/contagem_encerrada/)
    })

    it('contagem_ajuste: operação de ajuste fora da aprovada', async () => {
      await expect(outraContagem({ operacao_ajuste_id: randomUUID() })).rejects.toThrow(
        /contagem_ajuste/,
      )
    })
  })

  describe('contagem_item', () => {
    it('contagem_item_qtd: sistema negativo', async () => {
      await expect(inserirItem(itemDeBalde(), { qtd_sistema: -1 })).rejects.toThrow(
        /contagem_item_qtd/,
      )
    })

    it('contagem_item_qtd: contada negativa', async () => {
      await expect(inserirItem(itemDeBalde(), { ...contado(), qtd_contada: -1 })).rejects.toThrow(
        /contagem_item_qtd/,
      )
    })

    it('contagem_item_unidade: unidade contada como 2', async () => {
      await expect(inserirItem(itemDeUnidade(), { ...contado(), qtd_contada: 2 })).rejects.toThrow(
        /contagem_item_unidade/,
      )
    })

    it('contagem_item_encontrado: encontrado com quantidade no sistema', async () => {
      await expect(
        inserirItem(itemDeBalde(), { origem: 'ENCONTRADO', qtd_sistema: 3 }),
      ).rejects.toThrow(/contagem_item_encontrado/)
    })

    it('contagem_item_balde_local: balde sem local', async () => {
      await expect(inserirItem(itemDeBalde(), { local_id: null })).rejects.toThrow(
        /contagem_item_balde_local/,
      )
    })

    it('contagem_item_contado: contada sem marca nem autor', async () => {
      await expect(inserirItem(itemDeBalde(), { qtd_contada: 3 })).rejects.toThrow(
        /contagem_item_contado/,
      )
    })

    it('contagem_item_contado: marca sem quantidade', async () => {
      await expect(inserirItem(itemDeBalde(), { seq_contagem: 4 })).rejects.toThrow(
        /contagem_item_contado/,
      )
    })

    it('contagem_item_contado: quantidade e autor sem marca (o CHECK da 0010 aceitava)', async () => {
      await expect(
        inserirItem(itemDeBalde(), { ...contado(), seq_contagem: null }),
      ).rejects.toThrow(/contagem_item_contado/)
    })

    it('contagem_item_contado: quantidade e marca sem data', async () => {
      await expect(inserirItem(itemDeBalde(), { ...contado(), contado_em: null })).rejects.toThrow(
        /contagem_item_contado/,
      )
    })

    it('contagem_item_lida_com_local: unidade lida sem local da leitura', async () => {
      await expect(
        inserirItem(itemDeUnidade(), { ...contado(), local_contado_id: null }),
      ).rejects.toThrow(/contagem_item_lida_com_local/)
    })

    it('contagem_item_lida_com_local: unidade não lida (zero) sem local é aceita', async () => {
      await inserirItem(itemDeUnidade(), { ...contado(), qtd_contada: 0, local_contado_id: null })
    })

    it('contagem_item_texto: texto em item que confere', async () => {
      await expect(
        inserirItem(itemDeBalde(), { ...contado(), situacao: 'OK', texto: 'Confere' }),
      ).rejects.toThrow(/contagem_item_texto/)
    })

    it('contagem_item_texto: texto sem situação', async () => {
      await expect(inserirItem(itemDeBalde(), { texto: 'Sem situação' })).rejects.toThrow(
        /contagem_item_texto/,
      )
    })

    it('contagem_item_texto: texto em pendência e em alteração é aceito', async () => {
      await inserirItem(itemDeBalde(), { ...contado(), situacao: 'ALTERADO', texto: 'Mudou' })
      await inserirItem(itemDeUnidade(), {
        ...contado(),
        situacao: 'PENDENCIA',
        texto: 'Está como Em uso no sistema',
        caso: 7,
      })
    })

    it('contagem_item_caso: caso fora da tabela do §2.4', async () => {
      await expect(inserirItem(itemDeBalde(), { ...contado(), caso: 16 })).rejects.toThrow(
        /contagem_item_caso/,
      )
    })

    it('contagem_item_unidade_unica', async () => {
      await inserirItem(itemDeUnidade())
      await expect(inserirItem(itemDeUnidade())).rejects.toThrow(/contagem_item_unidade_unica/)
    })

    it('contagem_item_balde_unico', async () => {
      await inserirItem(itemDeBalde())
      await expect(inserirItem(itemDeBalde())).rejects.toThrow(/contagem_item_balde_unico/)
    })

    it('o mesmo balde em outra contagem é aceito', async () => {
      await inserirItem(itemDeBalde())
      const outra = randomUUID()
      await outraContagem({ id: outra })
      await inserirItem(itemDeBalde(), { contagem_id: outra })
    })
  })
})
