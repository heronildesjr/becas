import { Injectable } from '@nestjs/common'
import {
  chaveTexto,
  rotuloVariante,
  type BuscaCatalogo,
  type Cores,
  type ResumoCatalogo,
} from '@becas/shared'
import { PrismaService } from '../prisma/prisma.service'

const LIMITE_BUSCA = 5
const LIMITE_CORES = 50

@Injectable()
export class ConsultasService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Quantos registros ativos existem em cada recurso, no ativo efetivo: modelo exige tipo
   * ativo; variante exige modelo e tipo ativos. A grade inativa não conta contra o tipo.
   */
  async resumo(): Promise<ResumoCatalogo> {
    const ativo = { where: { ativo: true } }
    const [grades, tipos, modelos, variantes, kits] = await Promise.all([
      this.prisma.grade.count(ativo),
      this.prisma.tipoPeca.count(ativo),
      this.prisma.modelo.count({ where: { ativo: true, tipoPeca: { ativo: true } } }),
      this.prisma.variante.count({
        where: { ativo: true, modelo: { ativo: true, tipoPeca: { ativo: true } } },
      }),
      this.prisma.kit.count(ativo),
    ])
    return { grades, tipos, modelos, variantes, kits }
  }

  /**
   * Busca global: até 5 registros ativos (efetivos) de cada recurso, sem diferenciar acento
   * nem caixa.
   */
  async buscar(q: string): Promise<BuscaCatalogo> {
    const chave = chaveTexto(q)
    const contem = { contains: chave }
    const [tipos, modelos, variantes, kits] = await Promise.all([
      this.prisma.tipoPeca.findMany({
        where: { ativo: true, nomeChave: contem },
        select: { id: true, nome: true },
        orderBy: [{ nomeChave: 'asc' }, { id: 'asc' }],
        take: LIMITE_BUSCA,
      }),
      this.prisma.modelo.findMany({
        where: { ativo: true, tipoPeca: { ativo: true }, nomeChave: contem },
        select: { id: true, nome: true, tipoPeca: { select: { nome: true } } },
        orderBy: [{ nomeChave: 'asc' }, { id: 'asc' }],
        take: LIMITE_BUSCA,
      }),
      this.prisma.variante.findMany({
        where: {
          ativo: true,
          modelo: { ativo: true, tipoPeca: { ativo: true } },
          OR: [
            { modelo: { nomeChave: contem } },
            { corChave: contem },
            { tamanho: { rotuloChave: contem } },
          ],
        },
        select: {
          id: true,
          cor: true,
          modeloId: true,
          modelo: { select: { nome: true } },
          tamanho: { select: { rotulo: true } },
        },
        orderBy: [
          { modelo: { nomeChave: 'asc' } },
          { tamanho: { ordem: 'asc' } },
          { corChave: 'asc' },
          { id: 'asc' },
        ],
        take: LIMITE_BUSCA,
      }),
      this.prisma.kit.findMany({
        where: { ativo: true, nomeChave: contem },
        select: { id: true, nome: true },
        orderBy: [{ nomeChave: 'asc' }, { id: 'asc' }],
        take: LIMITE_BUSCA,
      }),
    ])
    return {
      tipos,
      modelos: modelos.map((m) => ({ id: m.id, nome: m.nome, tipo: m.tipoPeca.nome })),
      variantes: variantes.map((v) => ({
        id: v.id,
        modeloId: v.modeloId,
        rotulo: rotuloVariante({ modelo: v.modelo.nome, tamanho: v.tamanho.rotulo, cor: v.cor }),
      })),
      kits,
    }
  }

  /** Cores já usadas, uma grafia por chave (a da variante mais antiga), para sugestão. */
  async cores(q: string): Promise<Cores> {
    const linhas = await this.prisma.variante.findMany({
      where: { corChave: { contains: chaveTexto(q) } },
      select: { cor: true },
      distinct: ['corChave'],
      orderBy: [{ corChave: 'asc' }, { criadoEm: 'asc' }],
      take: LIMITE_CORES,
    })
    return { data: linhas.map((l) => l.cor) }
  }
}
