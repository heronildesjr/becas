import { Injectable } from '@nestjs/common'
import {
  chaveTexto,
  regrasTipoPeca,
  type AtualizarTipoPecaInput,
  type CriarTipoPecaInput,
  type ListarTiposPecaQuery,
  type Paginado,
  type TipoPeca,
} from '@becas/shared'
import { conflito, naoEncontrado, validacao } from '../comum/erro-api'
import { montarPaginado, saltar } from '../comum/paginacao'
import { ehUnicidade } from '../comum/prisma-erros'
import { transacionarSerializavel } from '../comum/transacao'
import type { Prisma } from '../generated/prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import {
  SELECAO_TIPO,
  contarVariantesPorTipo,
  tipoParaApi,
  tiposComMovimento,
  type Db,
  type LinhaTipo,
} from './mapeadores'

const nomeRepetido = () =>
  conflito('Já existe um tipo de peça com este nome', [
    { path: 'nome', message: 'Já existe um tipo de peça com este nome' },
  ])

async function montar(db: Db, linhas: LinhaTipo[]): Promise<TipoPeca[]> {
  const ids = linhas.map((l) => l.id)
  const variantes = await contarVariantesPorTipo(db, ids)
  const comMovimento = await tiposComMovimento(db, ids)
  return linhas.map((linha) => tipoParaApi(linha, variantes, comMovimento))
}

/** A grade existe e está ativa? Senão, 400 no campo `gradeId`. */
async function exigirGradeAtiva(db: Db, gradeId: string): Promise<void> {
  const grade = await db.grade.findUnique({ where: { id: gradeId }, select: { ativo: true } })
  if (!grade || !grade.ativo) {
    const mensagem = grade ? 'A grade está inativa' : 'Grade não encontrada'
    throw validacao('Dados inválidos', [{ path: 'gradeId', message: mensagem }])
  }
}

@Injectable()
export class TiposService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(query: ListarTiposPecaQuery): Promise<Paginado<TipoPeca>> {
    const busca = chaveTexto(query.q)
    const where: Prisma.TipoPecaWhereInput = {
      ...(busca ? { nomeChave: { contains: busca } } : {}),
      ...(query.rastreio ? { rastreio: query.rastreio } : {}),
      ...(query.gradeId ? { gradeId: query.gradeId } : {}),
      ...(query.ativo === undefined ? {} : { ativo: query.ativo }),
    }
    const campo = query.sort === undefined || query.sort === 'nome' ? 'nomeChave' : query.sort
    const [total, linhas] = await Promise.all([
      this.prisma.tipoPeca.count({ where }),
      this.prisma.tipoPeca.findMany({
        where,
        select: SELECAO_TIPO,
        orderBy: [{ [campo]: query.order }, { id: 'asc' }],
        skip: saltar(query),
        take: query.pageSize,
      }),
    ])
    return montarPaginado(query, total, await montar(this.prisma, linhas))
  }

  async buscar(id: string): Promise<TipoPeca> {
    const linha = await this.prisma.tipoPeca.findUnique({ where: { id }, select: SELECAO_TIPO })
    if (!linha) throw naoEncontrado('Tipo de peça não encontrado')
    const [tipo] = await montar(this.prisma, [linha])
    if (!tipo) throw naoEncontrado('Tipo de peça não encontrado')
    return tipo
  }

  async criar(entrada: CriarTipoPecaInput): Promise<TipoPeca> {
    try {
      const criado = await transacionarSerializavel(this.prisma, async (tx) => {
        const nomeChave = chaveTexto(entrada.nome)
        if (await tx.tipoPeca.findUnique({ where: { nomeChave }, select: { id: true } })) {
          throw nomeRepetido()
        }
        await exigirGradeAtiva(tx, entrada.gradeId)
        return tx.tipoPeca.create({
          data: { ...entrada, nomeChave },
          select: SELECAO_TIPO,
        })
      })
      // a resposta é montada depois do commit: ler movimento dentro da transação serializável
      // criaria dependência de leitura com cada movimento do almoxarifado
      const [tipo] = await montar(this.prisma, [criado])
      if (!tipo) throw naoEncontrado('Tipo de peça não encontrado')
      return tipo
    } catch (erro) {
      if (ehUnicidade(erro)) throw nomeRepetido()
      throw erro
    }
  }

  async atualizar(id: string, entrada: AtualizarTipoPecaInput): Promise<TipoPeca> {
    try {
      const gravado = await transacionarSerializavel(
        this.prisma,
        async (tx) => {
          const atual = await tx.tipoPeca.findUnique({ where: { id }, select: SELECAO_TIPO })
          if (!atual) throw naoEncontrado('Tipo de peça não encontrado')

          // regras entre campos valem para o estado resultante, não só para o patch
          const problemas = regrasTipoPeca({
            rastreio: entrada.rastreio ?? atual.rastreio,
            limiaresReavaliacao: entrada.limiaresReavaliacao ?? atual.limiaresReavaliacao,
          })
          if (problemas.length > 0) throw validacao('Dados inválidos', problemas)

          if (entrada.nome !== undefined) {
            const outro = await tx.tipoPeca.findFirst({
              where: { nomeChave: chaveTexto(entrada.nome), id: { not: id } },
              select: { id: true },
            })
            if (outro) throw nomeRepetido()
          }

          if (entrada.rastreio !== undefined && entrada.rastreio !== atual.rastreio) {
            if ((await tiposComMovimento(tx, [id])).has(id)) {
              const mensagem = 'Já existe estoque deste tipo. O rastreio não pode mais mudar.'
              throw conflito(mensagem, [{ path: 'rastreio', message: mensagem }])
            }
          }

          if (entrada.gradeId !== undefined && entrada.gradeId !== atual.gradeId) {
            await exigirGradeAtiva(tx, entrada.gradeId)
            const totalVariantes = await tx.variante.count({
              where: { modelo: { tipoPecaId: id } },
            })
            if (totalVariantes > 0) {
              const mensagem = 'Não é possível trocar a grade: já existem variantes deste tipo'
              throw conflito(mensagem, [{ path: 'gradeId', message: mensagem }])
            }
          }

          if (entrada.ativo === false && atual.ativo) {
            const kits = await tx.kit.findMany({
              where: { ativo: true, itens: { some: { tipoPecaId: id } } },
              select: { nome: true },
              orderBy: { nomeChave: 'asc' },
            })
            if (kits.length > 0) {
              const mensagem = `Em uso nos kits ativos: ${kits.map((k) => k.nome).join(', ')}. Desative ou altere os kits antes.`
              throw conflito(mensagem, [{ path: 'ativo', message: mensagem }])
            }
          }

          return tx.tipoPeca.update({
            where: { id },
            data: {
              ...entrada,
              ...(entrada.nome === undefined ? {} : { nomeChave: chaveTexto(entrada.nome) }),
            },
            select: SELECAO_TIPO,
          })
        },
        { tentativas: 4 },
      )
      // o movimento só é lido dentro da transação quando o rastreio muda (acima)
      const [tipo] = await montar(this.prisma, [gravado])
      if (!tipo) throw naoEncontrado('Tipo de peça não encontrado')
      return tipo
    } catch (erro) {
      if (ehUnicidade(erro)) throw nomeRepetido()
      throw erro
    }
  }
}
