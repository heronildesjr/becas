import { Injectable } from '@nestjs/common'
import {
  ROTULO_CONDICAO,
  chaveTexto,
  condicaoAtende,
  type AtualizarKitInput,
  type CriarKitInput,
  type DetalheErro,
  type Kit,
  type KitItemEntrada,
  type ListarKitsQuery,
  type Paginado,
} from '@becas/shared'
import { conflito, naoEncontrado, validacao } from '../comum/erro-api'
import { montarPaginado, saltar } from '../comum/paginacao'
import { ehUnicidade } from '../comum/prisma-erros'
import { transacionarSerializavel } from '../comum/transacao'
import type { Prisma } from '../generated/prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { SELECAO_KIT, kitParaApi, type Db } from './mapeadores'

const nomeRepetido = () =>
  conflito('Já existe um kit com este nome', [
    { path: 'nome', message: 'Já existe um kit com este nome' },
  ])

/**
 * Referências dos itens contra o banco (400 no campo do item) e, para kit ativo, tipo e
 * modelo ativos (409). As regras sem banco já passaram pelo schema do shared.
 */
async function validarItens(db: Db, itens: KitItemEntrada[], kitAtivo: boolean): Promise<void> {
  const [tipos, modelos] = await Promise.all([
    db.tipoPeca.findMany({
      where: { id: { in: itens.map((i) => i.tipoPecaId) } },
      select: { id: true, ativo: true, condicaoMinLocacao: true },
    }),
    db.modelo.findMany({
      where: { id: { in: itens.flatMap((i) => (i.modeloId === null ? [] : [i.modeloId])) } },
      select: { id: true, ativo: true, tipoPecaId: true },
    }),
  ])
  const tipoPorId = new Map(tipos.map((t) => [t.id, t]))
  const modeloPorId = new Map(modelos.map((m) => [m.id, m]))

  const invalidos: DetalheErro[] = []
  const inativos: DetalheErro[] = []
  itens.forEach((item, i) => {
    const tipo = tipoPorId.get(item.tipoPecaId)
    if (!tipo) {
      invalidos.push({ path: `itens.${i}.tipoPecaId`, message: 'Tipo de peça não encontrado' })
      return
    }
    if (item.modeloId !== null) {
      const modelo = modeloPorId.get(item.modeloId)
      if (!modelo) {
        invalidos.push({ path: `itens.${i}.modeloId`, message: 'Modelo não encontrado' })
      } else if (modelo.tipoPecaId !== tipo.id) {
        invalidos.push({
          path: `itens.${i}.modeloId`,
          message: 'O modelo não é deste tipo de peça',
        })
      } else if (!modelo.ativo) {
        inativos.push({ path: `itens.${i}.modeloId`, message: 'O modelo está inativo' })
      }
    }
    if (item.condicaoMin !== null && !condicaoAtende(item.condicaoMin, tipo.condicaoMinLocacao)) {
      invalidos.push({
        path: `itens.${i}.condicaoMin`,
        message: `Não pode ser menos exigente que a do tipo (${ROTULO_CONDICAO[tipo.condicaoMinLocacao]})`,
      })
    }
    if (!tipo.ativo) {
      inativos.push({ path: `itens.${i}.tipoPecaId`, message: 'O tipo de peça está inativo' })
    }
  })
  if (invalidos.length > 0) throw validacao('Dados inválidos', invalidos)
  if (kitAtivo && inativos.length > 0) {
    throw conflito('Um kit ativo só pode usar tipos de peça e modelos ativos', inativos)
  }
  await validarCores(db, itens)
}

/**
 * D-097: a cor fixa de um item precisa existir em alguma variante do tipo (ou do modelo, quando o
 * item tem modelo), em qualquer estado; senão o item nunca teria peça candidata (409).
 */
async function validarCores(db: Db, itens: KitItemEntrada[]): Promise<void> {
  const comCor = itens.flatMap((item, indice) =>
    item.corFixa === null ? [] : [{ item, indice, chave: chaveTexto(item.corFixa) }],
  )
  if (comCor.length === 0) return
  const variantes = await db.variante.findMany({
    where: {
      corChave: { in: [...new Set(comCor.map((c) => c.chave))] },
      modelo: { tipoPecaId: { in: [...new Set(comCor.map((c) => c.item.tipoPecaId))] } },
    },
    select: { corChave: true, modeloId: true, modelo: { select: { tipoPecaId: true } } },
  })
  const semVariante: DetalheErro[] = []
  for (const { item, indice, chave } of comCor) {
    const existe = variantes.some(
      (v) =>
        v.corChave === chave &&
        v.modelo.tipoPecaId === item.tipoPecaId &&
        (item.modeloId === null || v.modeloId === item.modeloId),
    )
    if (!existe) {
      semVariante.push({
        path: `itens.${indice}.corFixa`,
        message: `Nenhum modelo deste item tem a cor ${item.corFixa ?? ''}`,
      })
    }
  }
  if (semVariante.length > 0) {
    throw conflito(semVariante[0]?.message ?? 'Cor sem variante', semVariante)
  }
}

/** O item como vai ao banco: a cor fixa leva a chave junto (D-043). */
function itemParaGravar(item: KitItemEntrada, ordem: number) {
  return {
    tipoPecaId: item.tipoPecaId,
    modeloId: item.modeloId,
    qtd: item.qtd,
    obrigatorio: item.obrigatorio,
    regraCor: item.regraCor,
    corFixa: item.corFixa,
    corFixaChave: item.corFixa === null ? null : chaveTexto(item.corFixa),
    condicaoMin: item.condicaoMin,
    ordem,
  }
}

@Injectable()
export class KitsService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(query: ListarKitsQuery): Promise<Paginado<Kit>> {
    const busca = chaveTexto(query.q)
    const where: Prisma.KitWhereInput = {
      ...(busca ? { nomeChave: { contains: busca } } : {}),
      ...(query.ativo === undefined ? {} : { ativo: query.ativo }),
    }
    const campo = query.sort === 'criadoEm' ? 'criadoEm' : 'nomeChave'
    const [total, linhas] = await Promise.all([
      this.prisma.kit.count({ where }),
      this.prisma.kit.findMany({
        where,
        select: SELECAO_KIT,
        orderBy: [{ [campo]: query.order }, { id: 'asc' }],
        skip: saltar(query),
        take: query.pageSize,
      }),
    ])
    return montarPaginado(query, total, linhas.map(kitParaApi))
  }

  async buscar(id: string): Promise<Kit> {
    const linha = await this.prisma.kit.findUnique({ where: { id }, select: SELECAO_KIT })
    if (!linha) throw naoEncontrado('Kit não encontrado')
    return kitParaApi(linha)
  }

  async criar(entrada: CriarKitInput): Promise<Kit> {
    try {
      return await transacionarSerializavel(this.prisma, async (tx) => {
        const nomeChave = chaveTexto(entrada.nome)
        if (await tx.kit.findUnique({ where: { nomeChave }, select: { id: true } })) {
          throw nomeRepetido()
        }
        await validarItens(tx, entrada.itens, true)
        const criado = await tx.kit.create({
          data: {
            nome: entrada.nome,
            nomeChave,
            descricao: entrada.descricao,
            itens: { create: entrada.itens.map(itemParaGravar) },
          },
          select: SELECAO_KIT,
        })
        return kitParaApi(criado)
      })
    } catch (erro) {
      if (ehUnicidade(erro)) throw nomeRepetido()
      throw erro
    }
  }

  async atualizar(id: string, entrada: AtualizarKitInput): Promise<Kit> {
    try {
      return await transacionarSerializavel(this.prisma, async (tx) => {
        const atual = await tx.kit.findUnique({ where: { id }, select: SELECAO_KIT })
        if (!atual) throw naoEncontrado('Kit não encontrado')

        if (entrada.nome !== undefined) {
          const outro = await tx.kit.findFirst({
            where: { nomeChave: chaveTexto(entrada.nome), id: { not: id } },
            select: { id: true },
          })
          if (outro) throw nomeRepetido()
        }

        const ativo = entrada.ativo ?? atual.ativo
        const ativando = entrada.ativo === true && !atual.ativo
        if (entrada.itens !== undefined) {
          await validarItens(tx, entrada.itens, ativo)
        } else if (ativando) {
          // ativar sem trocar os itens: confere os já gravados
          await validarItens(
            tx,
            atual.itens.map((i) => ({
              tipoPecaId: i.tipoPeca.id,
              modeloId: i.modelo?.id ?? null,
              qtd: i.qtd,
              obrigatorio: i.obrigatorio,
              regraCor: i.regraCor,
              corFixa: i.corFixa,
              condicaoMin: null,
            })),
            true,
          )
        }

        if (entrada.itens !== undefined) {
          await tx.kitItem.deleteMany({ where: { kitId: id } })
          await tx.kitItem.createMany({
            data: entrada.itens.map((item, ordem) => ({
              ...itemParaGravar(item, ordem),
              kitId: id,
            })),
          })
        }
        const gravado = await tx.kit.update({
          where: { id },
          data: {
            ...(entrada.nome === undefined
              ? {}
              : { nome: entrada.nome, nomeChave: chaveTexto(entrada.nome) }),
            ...(entrada.descricao === undefined ? {} : { descricao: entrada.descricao }),
            ...(entrada.ativo === undefined ? {} : { ativo: entrada.ativo }),
          },
          select: SELECAO_KIT,
        })
        return kitParaApi(gravado)
      })
    } catch (erro) {
      if (ehUnicidade(erro)) throw nomeRepetido()
      throw erro
    }
  }
}
