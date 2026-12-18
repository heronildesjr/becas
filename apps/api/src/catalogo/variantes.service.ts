import { Injectable } from '@nestjs/common'
import {
  chaveTexto,
  combinarVariantes,
  tamanhosForaDaGrade,
  type AtualizarVarianteInput,
  type GerarVariantesInput,
  type ListarVariantesQuery,
  type Paginado,
  type PreviaVariantes,
  type ResultadoLote,
  type Variante,
} from '@becas/shared'
import { conflito, naoEncontrado, validacao } from '../comum/erro-api'
import { montarPaginado, saltar } from '../comum/paginacao'
import { ehUnicidade } from '../comum/prisma-erros'
import { transacionarSerializavel } from '../comum/transacao'
import type { Prisma } from '../generated/prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { SELECAO_VARIANTE, varianteParaApi, type Db } from './mapeadores'

const corRepetida = () =>
  conflito('Já existe uma variante com esta cor para o modelo e o tamanho', [
    { path: 'cor', message: 'Já existe uma variante com esta cor para o modelo e o tamanho' },
  ])

@Injectable()
export class VariantesService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(query: ListarVariantesQuery): Promise<Paginado<Variante>> {
    const busca = chaveTexto(query.q)
    const where: Prisma.VarianteWhereInput = {
      ...(busca
        ? {
            OR: [
              { modelo: { nomeChave: { contains: busca } } },
              { corChave: { contains: busca } },
              { tamanho: { rotuloChave: { contains: busca } } },
            ],
          }
        : {}),
      ...(query.tipoPecaId ? { modelo: { tipoPecaId: query.tipoPecaId } } : {}),
      ...(query.modeloId ? { modeloId: query.modeloId } : {}),
      ...(query.tamanhoId ? { tamanhoId: query.tamanhoId } : {}),
      ...(query.ativo === undefined ? {} : { ativo: query.ativo }),
    }
    const d = query.order
    const porModelo: Prisma.VarianteOrderByWithRelationInput = { modelo: { nomeChave: d } }
    const porTamanho: Prisma.VarianteOrderByWithRelationInput = { tamanho: { ordem: d } }
    const porCor: Prisma.VarianteOrderByWithRelationInput = { corChave: d }
    // padrão: modelo, ordem do tamanho, cor; o campo pedido vem primeiro
    const ordem: Prisma.VarianteOrderByWithRelationInput[] =
      query.sort === 'criadoEm'
        ? [{ criadoEm: d }]
        : query.sort === 'tamanho'
          ? [porTamanho, { modelo: { nomeChave: 'asc' } }, { corChave: 'asc' }]
          : query.sort === 'cor'
            ? [porCor, { modelo: { nomeChave: 'asc' } }, { tamanho: { ordem: 'asc' } }]
            : [porModelo, { tamanho: { ordem: 'asc' } }, { corChave: 'asc' }]
    const [total, linhas] = await Promise.all([
      this.prisma.variante.count({ where }),
      this.prisma.variante.findMany({
        where,
        select: SELECAO_VARIANTE,
        orderBy: [...ordem, { id: 'asc' }],
        skip: saltar(query),
        take: query.pageSize,
      }),
    ])
    return montarPaginado(query, total, linhas.map(varianteParaApi))
  }

  /** Mostra o que o lote criaria, sem gravar. */
  async previa(entrada: GerarVariantesInput): Promise<PreviaVariantes> {
    const combinacoes = await this.prisma.$transaction(async (tx) => {
      await this.validarLote(tx, entrada)
      return this.combinar(tx, entrada)
    })
    const existentes = combinacoes.filter((c) => c.existe).length
    return { novas: combinacoes.length - existentes, existentes, combinacoes }
  }

  /** Idempotente: o que já existe (pela chave da cor) fica como está. */
  async gerarLote(entrada: GerarVariantesInput): Promise<ResultadoLote> {
    return transacionarSerializavel(this.prisma, async (tx) => {
      await this.validarLote(tx, entrada)
      const total = entrada.tamanhoIds.length * entrada.cores.length
      const { count } = await tx.variante.createMany({
        data: entrada.tamanhoIds.flatMap((tamanhoId) =>
          entrada.cores.map((cor) => ({
            modeloId: entrada.modeloId,
            tamanhoId,
            cor,
            corChave: chaveTexto(cor),
          })),
        ),
        skipDuplicates: true,
      })
      return { criadas: count, existentes: total - count }
    })
  }

  async atualizar(id: string, entrada: AtualizarVarianteInput): Promise<Variante> {
    try {
      return await transacionarSerializavel(this.prisma, async (tx) => {
        const atual = await tx.variante.findUnique({
          where: { id },
          select: { id: true, modeloId: true, tamanhoId: true },
        })
        if (!atual) throw naoEncontrado('Variante não encontrada')

        if (entrada.cor !== undefined) {
          const outra = await tx.variante.findFirst({
            where: {
              modeloId: atual.modeloId,
              tamanhoId: atual.tamanhoId,
              corChave: chaveTexto(entrada.cor),
              id: { not: id },
            },
            select: { id: true },
          })
          if (outra) throw corRepetida()
        }

        const gravada = await tx.variante.update({
          where: { id },
          data: {
            ...(entrada.cor === undefined
              ? {}
              : { cor: entrada.cor, corChave: chaveTexto(entrada.cor) }),
            ...(entrada.ativo === undefined ? {} : { ativo: entrada.ativo }),
            ...(entrada.estoqueMinimo === undefined
              ? {}
              : { estoqueMinimo: entrada.estoqueMinimo }),
          },
          select: SELECAO_VARIANTE,
        })
        return varianteParaApi(gravada)
      })
    } catch (erro) {
      if (ehUnicidade(erro)) throw corRepetida()
      throw erro
    }
  }

  /** Modelo existe, tamanhos são da grade do tipo e modelo e tipo estão ativos. */
  private async validarLote(db: Db, entrada: GerarVariantesInput): Promise<void> {
    const modelo = await db.modelo.findUnique({
      where: { id: entrada.modeloId },
      select: { ativo: true, tipoPeca: { select: { ativo: true, gradeId: true } } },
    })
    if (!modelo) {
      throw validacao('Dados inválidos', [{ path: 'modeloId', message: 'Modelo não encontrado' }])
    }
    const tamanhosDaGrade = await db.tamanho.findMany({
      where: { gradeId: modelo.tipoPeca.gradeId },
      select: { id: true },
    })
    const fora = tamanhosForaDaGrade(
      entrada.tamanhoIds,
      tamanhosDaGrade.map((t) => t.id),
    )
    if (fora.length > 0) {
      throw validacao(
        'Dados inválidos',
        fora.map((indice) => ({
          path: `tamanhoIds.${indice}`,
          message: 'Tamanho fora da grade do tipo de peça',
        })),
      )
    }
    if (!modelo.ativo || !modelo.tipoPeca.ativo) {
      throw conflito(
        modelo.ativo ? 'O tipo de peça deste modelo está inativo' : 'O modelo está inativo',
      )
    }
  }

  private async combinar(db: Db, entrada: GerarVariantesInput) {
    const existentes = await db.variante.findMany({
      where: {
        modeloId: entrada.modeloId,
        tamanhoId: { in: entrada.tamanhoIds },
        corChave: { in: entrada.cores.map(chaveTexto) },
      },
      select: { tamanhoId: true, corChave: true },
    })
    return combinarVariantes(entrada.tamanhoIds, entrada.cores, existentes)
  }
}
