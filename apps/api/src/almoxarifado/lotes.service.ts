import { Injectable } from '@nestjs/common'
import {
  chaveTexto,
  type CriarLoteInput,
  type ListarLotesQuery,
  type Lote,
  type LoteResumo,
  type Paginado,
} from '@becas/shared'
import { conflito, naoEncontrado, validacao } from '../comum/erro-api'
import { ehUnicidadeEm } from '../comum/prisma-erros'
import { montarPaginado, saltar } from '../comum/paginacao'
import { transacionarSerializavel } from '../comum/transacao'
import type { Prisma } from '../generated/prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { AlmoxarifadoService, OPCOES_ENTRADA } from './almoxarifado.service'
import {
  SELECAO_LOCAL,
  SELECAO_LOTE,
  loteParaApi,
  loteResumoParaApi,
  rotulosDosLocais,
  type Db,
} from './mapeadores'

/** A data do lote (`YYYY-MM-DD`) como instante UTC, para a coluna `date`. */
const dataDoLote = (data: string): Date => new Date(`${data}T00:00:00.000Z`)

@Injectable()
export class LotesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly almoxarifado: AlmoxarifadoService,
  ) {}

  async listar(query: ListarLotesQuery): Promise<Paginado<LoteResumo>> {
    const busca = query.q.trim()
    const where: Prisma.LoteEntradaWhereInput = {
      ...(query.tipo === undefined ? {} : { tipo: query.tipo }),
      ...(query.fornecedorId === undefined ? {} : { fornecedorId: query.fornecedorId }),
      ...(busca === ''
        ? {}
        : /^\d{1,9}$/.test(busca)
          ? { numero: Number(busca) }
          : {
              OR: [
                { obs: { contains: busca, mode: 'insensitive' } },
                { fornecedor: { nomeChave: { contains: chaveTexto(busca) } } },
              ],
            }),
    }
    // sem ordenação pedida: o lote mais novo primeiro
    const orderBy: Prisma.LoteEntradaOrderByWithRelationInput[] =
      query.sort === undefined
        ? [{ numero: 'desc' }]
        : [{ [query.sort]: query.order }, { numero: query.order }]
    const [total, linhas] = await Promise.all([
      this.prisma.loteEntrada.count({ where }),
      this.prisma.loteEntrada.findMany({
        where,
        select: SELECAO_LOTE,
        orderBy,
        skip: saltar(query),
        take: query.pageSize,
      }),
    ])
    return montarPaginado(query, total, linhas.map(loteResumoParaApi))
  }

  async buscar(id: string): Promise<Lote> {
    const linha = await this.prisma.loteEntrada.findUnique({ where: { id }, select: SELECAO_LOTE })
    if (!linha) throw naoEncontrado('Lote não encontrado')
    const locais = await this.prisma.local.findMany({ select: SELECAO_LOCAL })
    return loteParaApi(linha, rotulosDosLocais(locais))
  }

  /**
   * Grava o lote e dá entrada das peças pelo motor, tudo na mesma transação: o lote que falha
   * não deixa nem o cabeçalho. A transação é repetida em conflito de serialização.
   */
  async criar(
    entrada: CriarLoteInput,
    usuarioId: string,
    importacao?: { hash: string; arquivo: string | null },
    em?: Date,
  ): Promise<Lote> {
    const loteId = await this.gravar(entrada, usuarioId, importacao, em)
    return this.buscar(loteId)
  }

  private async gravar(
    entrada: CriarLoteInput,
    usuarioId: string,
    importacao?: { hash: string; arquivo: string | null },
    em?: Date,
  ): Promise<string> {
    try {
      return await this.gravarNaTransacao(entrada, usuarioId, importacao, em)
    } catch (erro) {
      // o índice único do hash decide quando dois envios do mesmo arquivo chegam juntos
      if (importacao !== undefined && ehUnicidadeEm(erro, 'importacao_hash')) {
        const mensagem = 'Este arquivo já foi importado.'
        throw conflito(mensagem, [{ path: 'arquivo', message: mensagem }])
      }
      throw erro
    }
  }

  private gravarNaTransacao(
    entrada: CriarLoteInput,
    usuarioId: string,
    importacao?: { hash: string; arquivo: string | null },
    em?: Date,
  ): Promise<string> {
    return transacionarSerializavel(
      this.prisma,
      async (tx) => {
        await this.conferirReferencias(tx, entrada)
        const lote = await tx.loteEntrada.create({
          data: {
            tipo: entrada.tipo,
            data: dataDoLote(entrada.data),
            fornecedorId: entrada.fornecedorId,
            obs: entrada.obs,
            criadoPorId: usuarioId,
            ...(importacao === undefined
              ? {}
              : { importacaoHash: importacao.hash, importacaoArquivo: importacao.arquivo }),
          },
          select: { id: true },
        })
        const itens = await tx.loteItem.createManyAndReturn({
          data: entrada.itens.map((item, ordem) => ({
            loteId: lote.id,
            ordem,
            varianteId: item.varianteId,
            condicao: item.condicao,
            localId: item.localId,
            qtd: item.qtd,
            custoUnit: item.custoUnit,
          })),
          select: { id: true, ordem: true },
        })
        const idDoItem = new Map(itens.map((i) => [i.ordem, i.id]))
        await this.almoxarifado.movimentar(
          {
            tipo: entrada.tipo === 'COMPRA' ? 'ENTRADA_COMPRA' : 'ENTRADA_LEGADO',
            itens: entrada.itens.map((item, ordem) => ({
              loteItemId: idDoItem.get(ordem) ?? '',
              varianteId: item.varianteId,
              rastreioEsperado: item.rastreioEsperado,
              condicao: item.condicao,
              localId: item.localId,
              qtd: item.qtd,
              custoUnit: item.custoUnit,
              adquiridaEm: entrada.data,
              codigos: item.codigos,
              corrigeBaixaId: item.corrigeBaixaId,
            })),
          },
          { usuarioId, tx, ...(em === undefined ? {} : { em }) },
        )
        return lote.id
      },
      OPCOES_ENTRADA,
    )
  }

  /**
   * Fornecedor, variantes e locais precisam existir antes de o lote ser gravado: as chaves
   * estrangeiras recusariam o item e a resposta seria um erro genérico em vez do campo certo.
   */
  private async conferirReferencias(tx: Db, entrada: CriarLoteInput): Promise<void> {
    const detalhes: { path: string; message: string }[] = []
    if (entrada.fornecedorId !== null) {
      const fornecedor = await tx.fornecedor.findUnique({
        where: { id: entrada.fornecedorId },
        select: { ativo: true },
      })
      if (!fornecedor) detalhes.push({ path: 'fornecedorId', message: 'Fornecedor não encontrado' })
      else if (!fornecedor.ativo) {
        detalhes.push({
          path: 'fornecedorId',
          message: 'O fornecedor está inativo. Escolha outro.',
        })
      }
    }
    const varianteIds = [...new Set(entrada.itens.map((i) => i.varianteId))]
    const localIds = [...new Set(entrada.itens.map((i) => i.localId))]
    const [variantes, locais] = await Promise.all([
      tx.variante.findMany({ where: { id: { in: varianteIds } }, select: { id: true } }),
      tx.local.findMany({ where: { id: { in: localIds } }, select: { id: true } }),
    ])
    const variantesExistentes = new Set(variantes.map((v) => v.id))
    const locaisExistentes = new Set(locais.map((l) => l.id))
    entrada.itens.forEach((item, i) => {
      if (!variantesExistentes.has(item.varianteId)) {
        detalhes.push({ path: `itens.${i}.varianteId`, message: 'Variante não encontrada.' })
      }
      if (!locaisExistentes.has(item.localId)) {
        detalhes.push({ path: `itens.${i}.localId`, message: 'Local de destino não encontrado.' })
      }
    })
    if (detalhes.length > 0) throw validacao('Dados inválidos', detalhes)
  }
}
