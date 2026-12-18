import { Injectable } from '@nestjs/common'
import {
  mensagemLocalInativo,
  montarAjuste,
  origemRefDaContagem,
  type DetalheErro,
  type ItemClassificado,
  type ResultadoAprovacao,
} from '@becas/shared'
import { AlmoxarifadoService } from '../almoxarifado/almoxarifado.service'
import type { Comando, Contexto } from '../almoxarifado/motor/comandos'
import { ErroApi, conflito } from '../comum/erro-api'
import { transacionarSerializavel, type OpcoesTransacao } from '../comum/transacao'
import { Prisma } from '../generated/prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { classificarContagem } from './classificacao'
import { ContagensService, travarContagem } from './contagens.service'
import { erroDeStatus } from './mapeadores'

/** A aprovação lê e ajusta uma contagem inteira (até 7000 itens): 30 s, com nova tentativa. */
const OPCOES_APROVACAO: OpcoesTransacao = {
  tentativas: 4,
  timeoutMs: 30_000,
  esperaMaximaMs: 10_000,
}

interface Desfecho {
  faltas: number
  sobras: number
  transferencias: number
  alterados: number
  pendencias: number
}

/**
 * Aprovação da contagem (§2.5 do plano da F3, D-091, D-093). Uma transação serializável: trava a
 * contagem, reclassifica todos os itens contra o estado atual e manda ao motor só o que a
 * classificação devolve como ação. É a única porta do `AJUSTE_INVENTARIO`; o estoque muda só pelo
 * `AlmoxarifadoService.movimentar()`, dentro desta transação.
 */
@Injectable()
export class AprovacaoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly almoxarifado: AlmoxarifadoService,
    private readonly contagens: ContagensService,
  ) {}

  async aprovar(id: string, usuarioId: string): Promise<ResultadoAprovacao> {
    // a função roda de novo a cada tentativa: nada de estado guardado fora dela
    const desfecho = await transacionarSerializavel(
      this.prisma,
      async (tx): Promise<Desfecho> => {
        // 1. trava exclusiva: segunda aprovação, aprovação e cancelamento em paralelo esperam aqui
        const contagem = await travarContagem(tx, id, 'exclusiva')
        if (contagem.status !== 'EM_REVISAO') throw erroDeStatus(contagem, 'aprovar')

        // 2 e 3. itens na ordem de id (a mesma do GET /itens sem filtro) e classificação atual
        const itens = await tx.contagemItem.findMany({
          where: { contagemId: id },
          select: {
            id: true,
            origem: true,
            varianteId: true,
            unidadeId: true,
            condicao: true,
            localId: true,
            localContadoId: true,
            qtdSistema: true,
            qtdContada: true,
            seqContagem: true,
          },
          orderBy: { id: 'asc' },
        })
        const { porItem, locais } = await classificarContagem(
          tx,
          { id, localId: contagem.local_id, seqAbertura: contagem.seq_abertura },
          itens,
        )
        const classificados = itens.map((item) => {
          const c = porItem.get(item.id)
          // defeito: o encerramento grava a contagem (ou o zero) de todo item
          if (c === undefined) throw new Error(`item ${item.id} sem classificação`)
          return { item, c }
        })

        // caso 15: destino inativo barra a aprovação inteira, antes de qualquer chamada ao motor
        const bloqueios: DetalheErro[] = classificados.flatMap(({ c }, indice) =>
          c.bloqueio === null
            ? []
            : [
                {
                  path: `itens.${indice}`,
                  message: mensagemLocalInativo(
                    locais.get(c.bloqueio.localId)?.nome ?? 'de destino',
                  ),
                },
              ],
        )
        if (bloqueios.length > 0) {
          throw conflito(
            bloqueios.length === 1
              ? (bloqueios[0]?.message ?? 'Local inativo')
              : `${bloqueios.length} itens vão para local inativo: reative ou reconte`,
            bloqueios,
          )
        }

        // 4 e 5. o ajuste (faltas e sobras) e uma transferência por local de destino, pelo motor
        const plano = montarAjuste(classificados.map(({ c }) => c))
        const contexto: Contexto = { usuarioId, origemRef: origemRefDaContagem(id), tx }
        let operacaoAjusteId: string | null = null
        if (plano.ajuste !== null) {
          const comando: Comando = { tipo: 'AJUSTE_INVENTARIO', ...plano.ajuste }
          operacaoAjusteId = (await this.noMotor(comando, contexto)).operacaoId
        }
        for (const t of plano.transferencias) {
          await this.noMotor(
            {
              tipo: 'TRANSFERENCIA_LOCAL',
              unidades: t.unidades,
              saldos: [],
              parametros: { localParaId: t.localParaId },
              motivo: null,
              fotoIds: [],
            },
            contexto,
          )
        }

        // 6. o que a aprovação viu fica gravado em cada item; a contagem fecha
        await gravarClassificacao(
          tx,
          classificados.map(({ item, c }) => ({ id: item.id, c })),
        )
        await tx.contagem.update({
          where: { id },
          data: {
            status: 'APROVADA',
            aprovadaPorId: usuarioId,
            aprovadaEm: new Date(),
            operacaoAjusteId,
          },
        })
        return contar(classificados.map(({ c }) => c))
      },
      OPCOES_APROVACAO,
    )

    return {
      contagem: await this.contagens.buscar(id),
      movimentos: {
        faltas: desfecho.faltas,
        sobras: desfecho.sobras,
        transferencias: desfecho.transferencias,
      },
      foraDoAjuste: { alterados: desfecho.alterados, pendencias: desfecho.pendencias },
    }
  }

  /**
   * Chama o motor dentro da transação. Uma recusa do motor aqui é defeito (a classificação devia
   * ter separado o alvo): sobe como 409 com os `details` dele. Qualquer outro erro (em especial o
   * de serialização, que pede nova tentativa) sobe intacto.
   */
  private async noMotor(comando: Comando, contexto: Contexto) {
    try {
      return await this.almoxarifado.movimentar(comando, contexto)
    } catch (erro) {
      if (erro instanceof ErroApi) {
        throw conflito(
          `O estoque recusou o ajuste: ${erro.message}`,
          erro.detalhes ?? [{ path: 'itens', message: erro.message }],
        )
      }
      throw erro
    }
  }
}

/** Quantos itens geraram cada tipo de ação e quantos ficaram fora do ajuste. */
function contar(classificados: readonly ItemClassificado[]): Desfecho {
  const d: Desfecho = { faltas: 0, sobras: 0, transferencias: 0, alterados: 0, pendencias: 0 }
  for (const c of classificados) {
    if (c.situacao === 'ALTERADO') d.alterados += 1
    else if (c.situacao === 'PENDENCIA') d.pendencias += 1
    const tipo = c.acao?.tipo
    if (tipo === 'FALTA_UNIDADE' || tipo === 'FALTA_SALDO') d.faltas += 1
    else if (tipo === 'SOBRA_UNIDADE' || tipo === 'SOBRA_SALDO') d.sobras += 1
    else if (tipo === 'TRANSFERENCIA') d.transferencias += 1
  }
  return d
}

/**
 * Grava situação, quantidade final, divergência, texto e caso de todos os itens num só comando.
 * O texto é um instantâneo: o relatório de uma contagem aprovada nunca o regera (migration 0011).
 */
async function gravarClassificacao(
  tx: Prisma.TransactionClient,
  itens: readonly { id: string; c: ItemClassificado }[],
): Promise<void> {
  if (itens.length === 0) return
  await tx.$executeRaw(
    Prisma.sql`UPDATE contagem_item AS ci SET qtd_sistema_final = k.f, divergencia = k.d,
        situacao = k.s::situacao_item_contagem, texto = k.t, caso = k.n
      FROM unnest(${itens.map((i) => i.id)}::uuid[], ${itens.map((i) => i.c.qtdSistemaFinal)}::int[],
        ${itens.map((i) => i.c.divergencia)}::int[], ${itens.map((i) => i.c.situacao)}::text[],
        ${itens.map((i) => i.c.texto)}::text[], ${itens.map((i) => i.c.caso)}::int[])
        AS k(id, f, d, s, t, n)
      WHERE ci.id = k.id`,
  )
}
