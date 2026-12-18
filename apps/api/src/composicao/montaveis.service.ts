import { Injectable } from '@nestjs/common'
import {
  calcularMontaveis,
  chaveTexto,
  condicaoMinimaEfetiva,
  linhasLivresNaData,
  type ItemDoKitCalculo,
  type MontaveisDoKit,
  type MontaveisQuery,
  type MontaveisResposta,
} from '@becas/shared'
import { validacao } from '../comum/erro-api'
import type { Prisma } from '../generated/prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { reservasQueContam } from '../disponibilidade/consultas'
import { carregarEstoqueAgregado } from './estoque-agregado'

const SELECAO_KIT_CALCULO = {
  id: true,
  nome: true,
  itens: {
    select: {
      id: true,
      ordem: true,
      qtd: true,
      obrigatorio: true,
      regraCor: true,
      corFixaChave: true,
      condicaoMin: true,
      tipoPeca: {
        select: {
          id: true,
          nome: true,
          condicaoMinLocacao: true,
          grade: {
            select: {
              tamanhos: {
                select: { id: true, rotulo: true, ordem: true },
                orderBy: [{ ordem: 'asc' }, { id: 'asc' }],
              },
            },
          },
        },
      },
      modelo: { select: { id: true, nome: true } },
    },
    orderBy: [{ ordem: 'asc' }, { id: 'asc' }],
  },
} as const satisfies Prisma.KitSelect

/**
 * Becas completas montáveis por kit (CONTEXT §2.6, §3 e §4.7 do plano da F3). Kits ativos, por
 * nome; o estoque é agregado uma vez para todos os tipos citados e o cálculo é a função pura do
 * shared, chamada uma vez por kit. Cada kit é calculado como se fosse o único.
 */
@Injectable()
export class MontaveisService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(query: MontaveisQuery): Promise<MontaveisResposta> {
    if (query.kitId !== undefined) {
      const existe = await this.prisma.kit.findUnique({
        where: { id: query.kitId },
        select: { id: true },
      })
      if (!existe) {
        throw validacao('Dados inválidos', [{ path: 'kitId', message: 'Kit não encontrado' }])
      }
    }
    const kits = await this.prisma.kit.findMany({
      where: { ativo: true, ...(query.kitId === undefined ? {} : { id: query.kitId }) },
      select: SELECAO_KIT_CALCULO,
      orderBy: [{ nomeChave: 'asc' }, { id: 'asc' }],
    })
    const tipos = [...new Set(kits.flatMap((k) => k.itens.map((i) => i.tipoPeca.id)))]
    const linhas = await carregarEstoqueAgregado(this.prisma, tipos)
    // Recorte "disponível em uma data" (F5): reservas que bloqueiam o dia, descontadas por nível.
    const linhasNaData =
      query.data === undefined
        ? undefined
        : linhasLivresNaData(
            linhas,
            await reservasQueContam(
              this.prisma,
              [...new Set(linhas.map((l) => l.varianteId))],
              query.data,
              query.data,
            ),
            query.data,
          )
    const geradoEm = new Date().toISOString()
    const corChave = query.cor === undefined || query.cor === '' ? null : chaveTexto(query.cor)

    const data = kits.map((kit): MontaveisDoKit => {
      const itens: ItemDoKitCalculo[] = kit.itens.map((i) => ({
        id: i.id,
        ordem: i.ordem,
        tipoPecaId: i.tipoPeca.id,
        tipoNome: i.tipoPeca.nome,
        modeloId: i.modelo?.id ?? null,
        modeloNome: i.modelo?.nome ?? null,
        qtd: i.qtd,
        obrigatorio: i.obrigatorio,
        regraCor: i.regraCor,
        corFixaChave: i.regraCor === 'FIXA' ? i.corFixaChave : null,
        condicaoMinima: condicaoMinimaEfetiva(i.condicaoMin, i.tipoPeca.condicaoMinLocacao),
        tamanhos: i.tipoPeca.grade.tamanhos,
      }))
      const tiposDoKit = new Set(itens.map((i) => i.tipoPecaId))
      const doKit = linhas.filter((l) => tiposDoKit.has(l.tipoPecaId))
      const doKitNaData = linhasNaData?.filter((l) => tiposDoKit.has(l.tipoPecaId))
      const cores = calcularMontaveis(itens, doKit, doKitNaData).filter(
        (c) => corChave === null || c.cor === null || chaveTexto(c.cor) === corChave,
      )
      return {
        kit: { id: kit.id, nome: kit.nome },
        cores,
        geradoEm,
        amostra: { pecas: doKit.reduce((soma, l) => soma + l.qtd, 0) },
      }
    })
    return { data }
  }
}
