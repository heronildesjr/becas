import { Injectable } from '@nestjs/common'
import {
  chaveTexto,
  type AtualizarModeloInput,
  type CriarModeloInput,
  type ListarModelosQuery,
  type Modelo,
  type Paginado,
} from '@becas/shared'
import { conflito, naoEncontrado, validacao } from '../comum/erro-api'
import { montarPaginado, saltar } from '../comum/paginacao'
import { ehUnicidade } from '../comum/prisma-erros'
import { transacionarSerializavel } from '../comum/transacao'
import type { Prisma } from '../generated/prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { SELECAO_MODELO, modeloParaApi, type Db } from './mapeadores'

const nomeRepetido = () =>
  conflito('Já existe um modelo com este nome neste tipo de peça', [
    { path: 'nome', message: 'Já existe um modelo com este nome neste tipo de peça' },
  ])

/** O tipo existe e está ativo? Senão, 400 no campo `tipoPecaId`. */
async function exigirTipoAtivo(db: Db, tipoPecaId: string): Promise<void> {
  const tipo = await db.tipoPeca.findUnique({ where: { id: tipoPecaId }, select: { ativo: true } })
  if (!tipo || !tipo.ativo) {
    const mensagem = tipo ? 'O tipo de peça está inativo' : 'Tipo de peça não encontrado'
    throw validacao('Dados inválidos', [{ path: 'tipoPecaId', message: mensagem }])
  }
}

@Injectable()
export class ModelosService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(query: ListarModelosQuery): Promise<Paginado<Modelo>> {
    const busca = chaveTexto(query.q)
    const where: Prisma.ModeloWhereInput = {
      ...(busca ? { nomeChave: { contains: busca } } : {}),
      ...(query.tipoPecaId ? { tipoPecaId: query.tipoPecaId } : {}),
      ...(query.ativo === undefined ? {} : { ativo: query.ativo }),
    }
    const direcao = query.order
    const ordem: Prisma.ModeloOrderByWithRelationInput =
      query.sort === 'criadoEm'
        ? { criadoEm: direcao }
        : query.sort === 'tipo'
          ? { tipoPeca: { nomeChave: direcao } }
          : { nomeChave: direcao }
    const [total, linhas] = await Promise.all([
      this.prisma.modelo.count({ where }),
      this.prisma.modelo.findMany({
        where,
        select: SELECAO_MODELO,
        orderBy: [ordem, { id: 'asc' }],
        skip: saltar(query),
        take: query.pageSize,
      }),
    ])
    return montarPaginado(query, total, linhas.map(modeloParaApi))
  }

  async buscar(id: string): Promise<Modelo> {
    const linha = await this.prisma.modelo.findUnique({ where: { id }, select: SELECAO_MODELO })
    if (!linha) throw naoEncontrado('Modelo não encontrado')
    return modeloParaApi(linha)
  }

  async criar(entrada: CriarModeloInput): Promise<Modelo> {
    try {
      return await transacionarSerializavel(this.prisma, async (tx) => {
        await exigirTipoAtivo(tx, entrada.tipoPecaId)
        const nomeChave = chaveTexto(entrada.nome)
        const igual = await tx.modelo.findUnique({
          where: { tipoPecaId_nomeChave: { tipoPecaId: entrada.tipoPecaId, nomeChave } },
          select: { id: true },
        })
        if (igual) throw nomeRepetido()
        const criado = await tx.modelo.create({
          data: { ...entrada, nomeChave },
          select: SELECAO_MODELO,
        })
        return modeloParaApi(criado)
      })
    } catch (erro) {
      if (ehUnicidade(erro)) throw nomeRepetido()
      throw erro
    }
  }

  async atualizar(id: string, entrada: AtualizarModeloInput): Promise<Modelo> {
    try {
      return await transacionarSerializavel(this.prisma, async (tx) => {
        const atual = await tx.modelo.findUnique({ where: { id }, select: SELECAO_MODELO })
        if (!atual) throw naoEncontrado('Modelo não encontrado')

        const tipoPecaId = entrada.tipoPecaId ?? atual.tipoPeca.id
        if (tipoPecaId !== atual.tipoPeca.id) {
          await exigirTipoAtivo(tx, tipoPecaId)
          const emKits = await tx.kitItem.count({ where: { modeloId: id } })
          if (atual._count.variantes > 0 || emKits > 0) {
            const mensagem =
              'Não é possível trocar o tipo de peça: o modelo tem variantes ou está em kits'
            throw conflito(mensagem, [{ path: 'tipoPecaId', message: mensagem }])
          }
        }

        if (entrada.nome !== undefined || tipoPecaId !== atual.tipoPeca.id) {
          const outro = await tx.modelo.findFirst({
            where: {
              tipoPecaId,
              nomeChave: chaveTexto(entrada.nome ?? atual.nome),
              id: { not: id },
            },
            select: { id: true },
          })
          if (outro) throw nomeRepetido()
        }

        if (entrada.ativo === false && atual.ativo) {
          const kits = await tx.kit.findMany({
            where: { ativo: true, itens: { some: { modeloId: id } } },
            select: { nome: true },
            orderBy: { nomeChave: 'asc' },
          })
          if (kits.length > 0) {
            const mensagem = `Em uso nos kits ativos: ${kits.map((k) => k.nome).join(', ')}. Desative ou altere os kits antes.`
            throw conflito(mensagem, [{ path: 'ativo', message: mensagem }])
          }
        }

        const gravado = await tx.modelo.update({
          where: { id },
          data: {
            ...entrada,
            ...(entrada.nome === undefined ? {} : { nomeChave: chaveTexto(entrada.nome) }),
          },
          select: SELECAO_MODELO,
        })
        return modeloParaApi(gravado)
      })
    } catch (erro) {
      if (ehUnicidade(erro)) throw nomeRepetido()
      throw erro
    }
  }
}
