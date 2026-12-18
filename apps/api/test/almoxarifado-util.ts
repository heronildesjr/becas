import type { NestExpressApplication } from '@nestjs/platform-express'
import { expect } from 'vitest'
import {
  chaveTexto,
  type Condicao,
  type Rastreio,
  type TipoLocal,
  type TipoMovimentoManual,
} from '@becas/shared'
import { AlmoxarifadoService } from '../src/almoxarifado/almoxarifado.service'
import { verificarConsistencia } from '../src/almoxarifado/consistencia'
import type { Comando, Contexto } from '../src/almoxarifado/motor/comandos'
import { PrismaService } from '../src/prisma/prisma.service'
import { criarGrade, criarModelo, criarTipo, criarVariante } from './catalogo-util'
import { criarUsuario } from './helpers'

export { sessaoDe } from './catalogo-util'

export async function criarLocal(
  app: NestExpressApplication,
  dados: { nome?: string; paiId?: string | null; tipo?: TipoLocal; ativo?: boolean } = {},
) {
  const nome = dados.nome ?? 'Sala do acervo'
  return app.get(PrismaService).local.create({
    data: {
      nome,
      nomeChave: chaveTexto(nome),
      paiId: dados.paiId ?? null,
      tipo: dados.tipo ?? 'SALA',
      ativo: dados.ativo ?? true,
    },
  })
}

export async function criarFornecedor(
  app: NestExpressApplication,
  dados: { nome?: string; contato?: string | null; ativo?: boolean } = {},
) {
  const nome = dados.nome ?? 'Malharia Sol'
  return app.get(PrismaService).fornecedor.create({
    data: {
      nome,
      nomeChave: chaveTexto(nome),
      contato: dados.contato ?? null,
      ativo: dados.ativo ?? true,
    },
  })
}

// ---- motor: cenário, entrada e conferência de consistência ----

export interface Cenario {
  usuarioId: string
  /** Variante de tipo UNITARIO (limiares de reavaliação 10 e 25). */
  unitaria: string
  /** Variante de tipo QUANTIDADE. */
  quantidade: string
  /** Segunda variante de tipo QUANTIDADE (outra cor). */
  quantidadeB: string
  salaA: string
  salaB: string
}

/** Catálogo mínimo (um tipo por unidade, um por quantidade), dois locais e um usuário. */
export async function criarCenario(app: NestExpressApplication): Promise<Cenario> {
  const usuario = await criarUsuario(app, { email: 'motor@exemplo.local', nome: 'Motor' })
  const grade = await criarGrade(app, { tamanhos: ['M'] })
  const tamanhoId = grade.tamanhos[0]?.id ?? ''
  const tipoU = await criarTipo(app, {
    gradeId: grade.id,
    nome: 'Beca',
    rastreio: 'UNITARIO',
    limiaresReavaliacao: [10, 25],
  })
  const tipoQ = await criarTipo(app, { gradeId: grade.id, nome: 'Capelo', rastreio: 'QUANTIDADE' })
  const modeloU = await criarModelo(app, { tipoPecaId: tipoU.id, nome: 'Beca tradicional' })
  const modeloQ = await criarModelo(app, { tipoPecaId: tipoQ.id, nome: 'Capelo padrão' })
  const unitaria = await criarVariante(app, { modeloId: modeloU.id, tamanhoId, cor: 'Preta' })
  const quantidade = await criarVariante(app, { modeloId: modeloQ.id, tamanhoId, cor: 'Preto' })
  const quantidadeB = await criarVariante(app, { modeloId: modeloQ.id, tamanhoId, cor: 'Azul' })
  const salaA = await criarLocal(app, { nome: 'Sala A' })
  const salaB = await criarLocal(app, { nome: 'Sala B' })
  return {
    usuarioId: usuario.usuario.id,
    unitaria: unitaria.id,
    quantidade: quantidade.id,
    quantidadeB: quantidadeB.id,
    salaA: salaA.id,
    salaB: salaB.id,
  }
}

/** Dá entrada de um item de lote pelo motor, criando antes o lote e o item. */
export async function darEntrada(
  app: NestExpressApplication,
  cenario: Pick<Cenario, 'usuarioId'>,
  dados: {
    varianteId: string
    localId: string
    qtd: number
    condicao?: Condicao
    tipo?: 'ENTRADA_COMPRA' | 'ENTRADA_LEGADO'
    codigos?: string[] | null
    custoUnit?: number | null
    corrigeBaixaId?: string | null
    rastreioEsperado?: Rastreio
    em?: Date
  },
) {
  const prisma = app.get(PrismaService)
  const rastreioEsperado =
    dados.rastreioEsperado ??
    (
      await prisma.variante.findUniqueOrThrow({
        where: { id: dados.varianteId },
        select: { modelo: { select: { tipoPeca: { select: { rastreio: true } } } } },
      })
    ).modelo.tipoPeca.rastreio
  const tipo = dados.tipo ?? 'ENTRADA_COMPRA'
  const condicao = dados.condicao ?? 'NOVA'
  const lote = await prisma.loteEntrada.create({
    data: {
      tipo: tipo === 'ENTRADA_COMPRA' ? 'COMPRA' : 'LEGADO',
      data: new Date('2026-01-10T00:00:00.000Z'),
      criadoPorId: cenario.usuarioId,
      itens: {
        create: {
          ordem: 0,
          varianteId: dados.varianteId,
          condicao,
          localId: dados.localId,
          qtd: dados.qtd,
          custoUnit: dados.custoUnit ?? null,
        },
      },
    },
    include: { itens: true },
  })
  const item = lote.itens[0]
  if (!item) throw new Error('item do lote não foi criado')
  return app.get(AlmoxarifadoService).movimentar(
    {
      tipo,
      itens: [
        {
          loteItemId: item.id,
          varianteId: dados.varianteId,
          rastreioEsperado,
          condicao,
          localId: dados.localId,
          qtd: dados.qtd,
          custoUnit: dados.custoUnit ?? null,
          adquiridaEm: '2026-01-10',
          codigos: dados.codigos ?? null,
          corrigeBaixaId: dados.corrigeBaixaId ?? null,
        },
      ],
    },
    { usuarioId: cenario.usuarioId, ...(dados.em === undefined ? {} : { em: dados.em }) },
  )
}

/** Atalho para as operações manuais pelo motor. */
export function mover(
  app: NestExpressApplication,
  usuarioId: string,
  comando: Extract<Comando, { tipo: TipoMovimentoManual }> | Extract<Comando, { tipo: 'BAIXA' }>,
  contexto: Partial<Contexto> = {},
) {
  return app.get(AlmoxarifadoService).movimentar(comando, { usuarioId, ...contexto })
}

/** O que está em estoque de uma variante, de verdade (lido das projeções). */
export async function estoqueDe(app: NestExpressApplication, varianteId: string) {
  const prisma = app.get(PrismaService)
  const [unidades, saldos, fora] = await Promise.all([
    prisma.unidade.findMany({ where: { varianteId }, orderBy: { codigo: 'asc' } }),
    prisma.saldo.findMany({ where: { varianteId, qtd: { gt: 0 } } }),
    prisma.saldoFora.findMany({ where: { varianteId, qtd: { gt: 0 } } }),
  ])
  return { unidades, saldos, fora }
}

/** Para o `afterEach` de todo teste de almoxarifado: a projeção tem de bater com o livro. */
export async function conferirConsistencia(app: NestExpressApplication): Promise<void> {
  expect(await verificarConsistencia(app.get(PrismaService))).toEqual({
    ok: true,
    divergencias: [],
  })
}
