import { Injectable } from '@nestjs/common'
import {
  chaveTexto,
  type AtualizarGradeInput,
  type CriarGradeInput,
  type DetalheErro,
  type Grade,
  type ListarGradesQuery,
  type Paginado,
  type TamanhoEntrada,
} from '@becas/shared'
import { conflito, naoEncontrado, validacao } from '../comum/erro-api'
import { montarPaginado, saltar } from '../comum/paginacao'
import { ehUnicidade } from '../comum/prisma-erros'
import { transacionarSerializavel } from '../comum/transacao'
import type { Prisma } from '../generated/prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import {
  SELECAO_GRADE,
  contarVariantesPorTamanho,
  gradeParaApi,
  type Db,
  type LinhaGrade,
} from './mapeadores'

const nomeRepetido = () =>
  conflito('Já existe uma grade com este nome', [
    { path: 'nome', message: 'Já existe uma grade com este nome' },
  ])

const dadosDoTamanho = (t: TamanhoEntrada, ordem: number) => ({
  rotulo: t.rotulo,
  rotuloChave: chaveTexto(t.rotulo),
  ordem,
  medidaMin: t.medidaMin,
  medidaMax: t.medidaMax,
})

async function montar(db: Db, linhas: LinhaGrade[]): Promise<Grade[]> {
  const ids = linhas.flatMap((g) => g.tamanhos.map((t) => t.id))
  const variantes = await contarVariantesPorTamanho(db, ids)
  return linhas.map((linha) => gradeParaApi(linha, variantes))
}

@Injectable()
export class GradesService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(query: ListarGradesQuery): Promise<Paginado<Grade>> {
    const busca = chaveTexto(query.q)
    const where: Prisma.GradeWhereInput = {
      ...(busca ? { nomeChave: { contains: busca } } : {}),
      ...(query.ativo === undefined ? {} : { ativo: query.ativo }),
    }
    const campo = query.sort === 'criadoEm' ? 'criadoEm' : 'nomeChave'
    const [total, linhas] = await Promise.all([
      this.prisma.grade.count({ where }),
      this.prisma.grade.findMany({
        where,
        select: SELECAO_GRADE,
        orderBy: [{ [campo]: query.order }, { id: 'asc' }],
        skip: saltar(query),
        take: query.pageSize,
      }),
    ])
    return montarPaginado(query, total, await montar(this.prisma, linhas))
  }

  async buscar(id: string): Promise<Grade> {
    const linha = await this.prisma.grade.findUnique({ where: { id }, select: SELECAO_GRADE })
    if (!linha) throw naoEncontrado('Grade não encontrada')
    const [grade] = await montar(this.prisma, [linha])
    if (!grade) throw naoEncontrado('Grade não encontrada')
    return grade
  }

  async criar(entrada: CriarGradeInput): Promise<Grade> {
    try {
      return await transacionarSerializavel(this.prisma, async (tx) => {
        const nomeChave = chaveTexto(entrada.nome)
        if (await tx.grade.findUnique({ where: { nomeChave }, select: { id: true } })) {
          throw nomeRepetido()
        }
        const criada = await tx.grade.create({
          data: {
            nome: entrada.nome,
            nomeChave,
            tamanhos: { create: entrada.tamanhos.map(dadosDoTamanho) },
          },
          select: SELECAO_GRADE,
        })
        const [grade] = await montar(tx, [criada])
        if (!grade) throw naoEncontrado('Grade não encontrada')
        return grade
      })
    } catch (erro) {
      if (ehUnicidade(erro)) throw nomeRepetido()
      throw erro
    }
  }

  async atualizar(id: string, entrada: AtualizarGradeInput): Promise<Grade> {
    try {
      return await transacionarSerializavel(this.prisma, async (tx) => {
        const atual = await tx.grade.findUnique({ where: { id }, select: { id: true } })
        if (!atual) throw naoEncontrado('Grade não encontrada')

        if (entrada.nome !== undefined) {
          const nomeChave = chaveTexto(entrada.nome)
          const outra = await tx.grade.findFirst({
            where: { nomeChave, id: { not: id } },
            select: { id: true },
          })
          if (outra) throw nomeRepetido()
        }

        if (entrada.tamanhos !== undefined) await this.gravarTamanhos(tx, id, entrada.tamanhos)

        const gravada = await tx.grade.update({
          where: { id },
          data: {
            ...(entrada.nome === undefined
              ? {}
              : { nome: entrada.nome, nomeChave: chaveTexto(entrada.nome) }),
            ...(entrada.ativo === undefined ? {} : { ativo: entrada.ativo }),
          },
          select: SELECAO_GRADE,
        })
        const [grade] = await montar(tx, [gravada])
        if (!grade) throw naoEncontrado('Grade não encontrada')
        return grade
      })
    } catch (erro) {
      if (ehUnicidade(erro)) throw nomeRepetido()
      throw erro
    }
  }

  /**
   * Diferença por id: os tamanhos mantidos conservam o id (variantes apontam para ele).
   * Ordem: valida tudo; apaga os removidos; grava chave provisória nos mantidos (para trocar
   * rótulos entre linhas sem violar a unicidade); grava os valores finais; cria os novos.
   */
  private async gravarTamanhos(tx: Db, gradeId: string, tamanhos: TamanhoEntrada[]): Promise<void> {
    const existentes = await tx.tamanho.findMany({
      where: { gradeId },
      select: { id: true, rotulo: true },
    })
    const idsExistentes = new Set(existentes.map((t) => t.id))

    const invalidos: DetalheErro[] = []
    const vistos = new Set<string>()
    tamanhos.forEach((t, indice) => {
      if (t.id === undefined) return
      if (!idsExistentes.has(t.id)) {
        invalidos.push({ path: `tamanhos.${indice}.id`, message: 'Tamanho de outra grade' })
      } else if (vistos.has(t.id)) {
        invalidos.push({ path: `tamanhos.${indice}.id`, message: 'Tamanho repetido' })
      }
      vistos.add(t.id)
    })
    if (invalidos.length > 0) throw validacao('Dados inválidos', invalidos)

    const removidos = existentes.filter((t) => !vistos.has(t.id))
    const comVariantes = await contarVariantesPorTamanho(
      tx,
      removidos.map((t) => t.id),
    )
    const bloqueado = removidos.find((t) => (comVariantes.get(t.id) ?? 0) > 0)
    if (bloqueado) {
      const mensagem = `O tamanho ${bloqueado.rotulo} tem variantes e não pode ser removido`
      throw conflito(mensagem, [{ path: 'tamanhos', message: mensagem }])
    }

    await tx.tamanho.deleteMany({ where: { id: { in: removidos.map((t) => t.id) } } })
    for (const id of vistos) {
      await tx.tamanho.update({ where: { id }, data: { rotuloChave: `~${id}` } })
    }
    for (const [ordem, t] of tamanhos.entries()) {
      if (t.id === undefined) {
        await tx.tamanho.create({ data: { gradeId, ...dadosDoTamanho(t, ordem) } })
      } else {
        await tx.tamanho.update({ where: { id: t.id }, data: dadosDoTamanho(t, ordem) })
      }
    }
  }
}
