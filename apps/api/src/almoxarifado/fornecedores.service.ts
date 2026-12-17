import { Injectable } from '@nestjs/common'
import {
  chaveTexto,
  type AtualizarFornecedorInput,
  type CriarFornecedorInput,
  type Fornecedor,
  type ListarFornecedoresQuery,
  type Paginado,
} from '@becas/shared'
import { conflito, naoEncontrado } from '../comum/erro-api'
import { montarPaginado, saltar } from '../comum/paginacao'
import { ehUnicidade } from '../comum/prisma-erros'
import { transacionarSerializavel } from '../comum/transacao'
import type { Prisma } from '../generated/prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { SELECAO_FORNECEDOR, fornecedorParaApi } from './mapeadores'

const nomeRepetido = () =>
  conflito('Já existe um fornecedor com este nome', [
    { path: 'nome', message: 'Já existe um fornecedor com este nome' },
  ])

@Injectable()
export class FornecedoresService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(query: ListarFornecedoresQuery): Promise<Paginado<Fornecedor>> {
    const busca = chaveTexto(query.q)
    const where: Prisma.FornecedorWhereInput = {
      ...(busca ? { nomeChave: { contains: busca } } : {}),
      ...(query.ativo === undefined ? {} : { ativo: query.ativo }),
    }
    const campo = query.sort === 'criadoEm' ? 'criadoEm' : 'nomeChave'
    const [total, linhas] = await Promise.all([
      this.prisma.fornecedor.count({ where }),
      this.prisma.fornecedor.findMany({
        where,
        select: SELECAO_FORNECEDOR,
        orderBy: [{ [campo]: query.order }, { id: 'asc' }],
        skip: saltar(query),
        take: query.pageSize,
      }),
    ])
    return montarPaginado(query, total, linhas.map(fornecedorParaApi))
  }

  async criar(entrada: CriarFornecedorInput): Promise<Fornecedor> {
    try {
      return await transacionarSerializavel(
        this.prisma,
        async (tx) => {
          const nomeChave = chaveTexto(entrada.nome)
          if (await tx.fornecedor.findUnique({ where: { nomeChave }, select: { id: true } })) {
            throw nomeRepetido()
          }
          const criado = await tx.fornecedor.create({
            data: { nome: entrada.nome, nomeChave, contato: entrada.contato },
            select: SELECAO_FORNECEDOR,
          })
          return fornecedorParaApi(criado)
        },
        { tentativas: 3 },
      )
    } catch (erro) {
      if (ehUnicidade(erro)) throw nomeRepetido()
      throw erro
    }
  }

  async atualizar(id: string, entrada: AtualizarFornecedorInput): Promise<Fornecedor> {
    try {
      return await transacionarSerializavel(
        this.prisma,
        async (tx) => {
          const atual = await tx.fornecedor.findUnique({ where: { id }, select: { id: true } })
          if (!atual) throw naoEncontrado('Fornecedor não encontrado')
          if (entrada.nome !== undefined) {
            const outro = await tx.fornecedor.findFirst({
              where: { nomeChave: chaveTexto(entrada.nome), id: { not: id } },
              select: { id: true },
            })
            if (outro) throw nomeRepetido()
          }
          const gravado = await tx.fornecedor.update({
            where: { id },
            data: {
              ...entrada,
              ...(entrada.nome === undefined ? {} : { nomeChave: chaveTexto(entrada.nome) }),
            },
            select: SELECAO_FORNECEDOR,
          })
          return fornecedorParaApi(gravado)
        },
        { tentativas: 3 },
      )
    } catch (erro) {
      if (ehUnicidade(erro)) throw nomeRepetido()
      throw erro
    }
  }
}
