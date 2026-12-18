import { Injectable } from '@nestjs/common'
import {
  caminhoDoLocal,
  chaveTexto,
  normalizarCodigo,
  rotuloCaminho,
  type BuscaAlmoxarifado,
  type ResumoAlmoxarifado,
} from '@becas/shared'
import { PrismaService } from '../prisma/prisma.service'
import { SELECAO_LOCAL, mapaDeNos } from './mapeadores'
import { contarPendentesDeReavaliacao } from './reavaliacao-sql'

const LIMITE_DA_BUSCA = 5

@Injectable()
export class ConsultasService {
  constructor(private readonly prisma: PrismaService) {}

  /** Totais do almoxarifado: alimentam os primeiros passos do início e a contagem do menu. */
  async resumo(): Promise<ResumoAlmoxarifado> {
    const [locais, fornecedores, lotes, unidades, saldo, fora, reavaliacoesPendentes] =
      await Promise.all([
        this.prisma.local.count(),
        this.prisma.fornecedor.count(),
        this.prisma.loteEntrada.count(),
        this.prisma.unidade.count({ where: { status: { not: 'BAIXADA' } } }),
        this.prisma.saldo.aggregate({ _sum: { qtd: true } }),
        this.prisma.saldoFora.aggregate({ _sum: { qtd: true } }),
        contarPendentesDeReavaliacao(this.prisma),
      ])
    return {
      locais,
      fornecedores,
      lotes,
      unidades,
      pecasEmSaldo: (saldo._sum.qtd ?? 0) + (fora._sum.qtd ?? 0),
      reavaliacoesPendentes,
    }
  }

  /** Unidades pelo começo do código (ou do rótulo) e locais pelo nome: até 5 de cada. */
  async buscar(q: string): Promise<BuscaAlmoxarifado> {
    const codigo = normalizarCodigo(q)
    const chave = chaveTexto(q)
    const [unidades, todosLocais] = await Promise.all([
      this.prisma.unidade.findMany({
        where: {
          OR: [
            { codigo: { startsWith: codigo } },
            { variante: { modelo: { nomeChave: { contains: chave } } } },
          ],
        },
        select: {
          id: true,
          codigo: true,
          variante: {
            select: {
              cor: true,
              tamanho: { select: { rotulo: true } },
              modelo: { select: { nome: true } },
            },
          },
        },
        orderBy: { codigo: 'asc' },
        take: LIMITE_DA_BUSCA,
      }),
      this.prisma.local.findMany({ select: SELECAO_LOCAL, orderBy: { nomeChave: 'asc' } }),
    ])
    const nos = mapaDeNos(todosLocais)
    return {
      unidades: unidades.map((u) => ({
        id: u.id,
        codigo: u.codigo,
        rotulo: `${u.variante.modelo.nome} ${u.variante.tamanho.rotulo} ${u.variante.cor}`,
      })),
      locais: todosLocais
        .filter((l) => l.nomeChave.includes(chave))
        .slice(0, LIMITE_DA_BUSCA)
        .map((l) => ({ id: l.id, caminho: rotuloCaminho(caminhoDoLocal(l.id, nos)) })),
    }
  }
}
