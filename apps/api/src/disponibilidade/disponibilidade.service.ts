import { Injectable } from '@nestjs/common'
import {
  avaliarDemanda,
  condicaoAtende,
  condicaoMinimaEfetiva,
  consultaDisponibilidadeSchema,
  itensReservaSchema,
  LIMITES_RESERVA,
  livrePorDia,
  periodoDeBloqueio,
  rotuloVariante,
  type Condicao,
  type DisponibilidadeResposta,
  type ItemReserva,
  type PecasPorCondicao,
  type ReservaDaVariante,
} from '@becas/shared'
import type { z } from 'zod'
import { conflito, validacao } from '../comum/erro-api'
import type { Db } from '../almoxarifado/mapeadores'
import { PrismaService } from '../prisma/prisma.service'
import {
  capacidadePorVariante,
  comoData,
  deData,
  RESERVA_CONTA,
  reservasQueContam,
} from './consultas'

/** Quem pede e de onde vem a reserva. A origem é opaca para este módulo (D-125). */
export interface ContextoReserva {
  /** Ex.: `pedido-item:<id>` (F6), `carrinho:<id>` (F8). Nunca vazia. */
  origemRef: string
  usuarioId?: string
  /** Hold do carrinho (RN-05): a reserva deixa de contar depois desses minutos. */
  holdMinutos?: number
}

export interface ReservaCriada {
  id: string
  varianteId: string
  qtd: number
  condicaoMinima: Condicao
  retirada: string
  devolucao: string
  inicio: string
  fim: string
  expiraEm: string | null
  origemRef: string
}

export interface Recusa {
  /** Posição do item na lista pedida. */
  indice: number
  varianteId: string
  qtd: number
  /** O menor livre no período, para a exigência do item. */
  livre: number
  /** O primeiro dia sem vaga. */
  diaFalta: string
}

export type ResultadoReserva =
  { ok: true; reservas: ReservaCriada[] } | { ok: false; recusas: Recusa[] }

interface VarianteDaReserva {
  id: string
  rotulo: string
  ativa: boolean
  prepDias: number
  higienizacaoDias: number
  condicaoMinLocacao: Condicao
}

interface Demanda {
  indice: number
  varianteId: string
  qtd: number
  condicaoMinima: Condicao
  retirada: string
  devolucao: string
  inicio: string
  fim: string
}

/** Folga das transações: N reservas da mesma variante esperam a trava uma atrás da outra. */
const OPCOES_TRANSACAO = { timeout: 20_000, maxWait: 15_000 } as const

/**
 * Disponibilidade por variante e por dia (CONTEXT §2.7, plano da F5). Único lugar que escreve em
 * `reserva`, `alocacao_unidade` e `demanda_negada` (guarda estática). Não chama o almoxarifado:
 * só lê a capacidade das projeções.
 */
@Injectable()
export class DisponibilidadeService {
  constructor(private readonly prisma: PrismaService) {}

  /** `GET /api/disponibilidade`. Não grava nada: consulta não é negativa (RN-09). */
  async consultar(bruto: unknown): Promise<DisponibilidadeResposta> {
    const query = analisar(consultaDisponibilidadeSchema, bruto)
    const variantes = await this.carregarVariantes(this.prisma, [query.varianteId])
    const variante = variantes.get(query.varianteId)
    if (!variante) {
      throw validacao('Dados inválidos', [
        { path: 'varianteId', message: 'Variante não encontrada' },
      ])
    }
    const demanda = this.demandaDe({ ...query, qtd: 1 }, variante, 0)
    const [capacidade, reservas] = await Promise.all([
      capacidadePorVariante(this.prisma, [variante.id]),
      reservasQueContam(this.prisma, [variante.id], demanda.inicio, demanda.fim),
    ])
    const pecas = capacidade.get(variante.id) ?? {}
    const dias = livrePorDia(pecas, reservas, demanda.condicaoMinima, demanda)
    return {
      variante: { id: variante.id, rotulo: variante.rotulo, ativa: variante.ativa },
      condicaoMinima: demanda.condicaoMinima,
      periodo: {
        retirada: demanda.retirada,
        devolucao: demanda.devolucao,
        inicio: demanda.inicio,
        fim: demanda.fim,
      },
      capacidade: somarAtende(pecas, demanda.condicaoMinima),
      livre: dias.reduce((menor, d) => Math.min(menor, d.livre), Number.POSITIVE_INFINITY),
      dias,
    }
  }

  /**
   * Reserva todos os itens ou nenhum (RN-04). Cada variante é travada (trava consultiva, em ordem
   * de id) antes de qualquer leitura; cada item é conferido dia a dia, já contando os itens
   * aceitos antes na mesma chamada. Recusa: grava uma `demanda_negada` por item que não coube e
   * nenhuma reserva; a transação confirma nos dois casos (D-130).
   */
  async reservar(itensBrutos: unknown, contexto: ContextoReserva): Promise<ResultadoReserva> {
    const itens = analisar(itensReservaSchema, itensBrutos, 'itens')
    const ctx = conferirContexto(contexto)
    return this.prisma.$transaction(async (tx) => {
      const ids = await travarVariantes(
        tx,
        itens.map((i) => i.varianteId),
      )
      const variantes = await this.carregarVariantes(tx, ids)
      const demandas = itens.map((item, indice) => {
        const variante = variantes.get(item.varianteId)
        if (!variante) {
          throw validacao('Dados inválidos', [
            { path: `itens.${indice}.varianteId`, message: 'Variante não encontrada' },
          ])
        }
        return this.demandaDe(item, variante, indice)
      })
      const recusas = await this.avaliar(tx, demandas)
      if (recusas.length > 0) {
        await this.registrarNegativas(tx, demandas, recusas, ctx)
        return { ok: false as const, recusas }
      }
      const expiraEm = await expiracao(tx, ctx.holdMinutos)
      const criadas = await tx.reserva.createManyAndReturn({
        data: demandas.map((d) => ({
          varianteId: d.varianteId,
          qtd: d.qtd,
          condicaoMinima: d.condicaoMinima,
          retirada: comoData(d.retirada),
          devolucao: comoData(d.devolucao),
          inicio: comoData(d.inicio),
          fim: comoData(d.fim),
          expiraEm,
          origemRef: ctx.origemRef,
          criadoPorId: ctx.usuarioId ?? null,
        })),
      })
      return { ok: true as const, reservas: criadas.map(reservaParaSaida) }
    }, OPCOES_TRANSACAO)
  }

  /** Como `reservar`, mas a recusa vira 409 `itens.N.qtd` (para quem chama por HTTP). */
  async reservarOuFalhar(itens: unknown, contexto: ContextoReserva): Promise<ReservaCriada[]> {
    const resultado = await this.reservar(itens, contexto)
    if (resultado.ok) return resultado.reservas
    throw conflitoDeVaga(resultado.recusas)
  }

  /**
   * Fecha o carrinho (RN-05): todos os holds viram reserva ou nenhum. Hold ainda válido já está
   * contado e só perde a validade; hold expirado passa de novo pela conferência como demanda nova
   * e pode virar negativa. Reserva liberada não se confirma (400).
   */
  async confirmar(
    reservaIds: readonly string[],
    contexto: ContextoReserva,
  ): Promise<ResultadoReserva> {
    const ctx = conferirContexto(contexto)
    if (reservaIds.length === 0) {
      throw validacao('Dados inválidos', [{ path: 'reservaIds', message: 'Informe as reservas' }])
    }
    return this.prisma.$transaction(async (tx) => {
      const previas = await tx.reserva.findMany({
        where: { id: { in: [...reservaIds] } },
        select: { varianteId: true },
      })
      await travarVariantes(
        tx,
        previas.map((p) => p.varianteId),
      )
      const linhas = await tx.$queryRaw<
        {
          id: string
          variante_id: string
          qtd: number
          condicao_minima: Condicao
          retirada: string
          devolucao: string
          inicio: string
          fim: string
          ativa: boolean
          vale: boolean
          expira_em: Date | null
        }[]
      >`SELECT r.id, r.variante_id, r.qtd, r.condicao_minima::text AS condicao_minima,
            to_char(r.retirada, 'YYYY-MM-DD') AS retirada, to_char(r.devolucao, 'YYYY-MM-DD') AS devolucao,
            to_char(r.inicio, 'YYYY-MM-DD') AS inicio, to_char(r.fim, 'YYYY-MM-DD') AS fim,
            r.ativa, (${RESERVA_CONTA}) AS vale, r.expira_em
          FROM reserva r WHERE r.id = ANY(${[...reservaIds]}::uuid[])`
      const porId = new Map(linhas.map((l) => [l.id, l]))
      reservaIds.forEach((id, indice) => {
        const linha = porId.get(id)
        if (!linha || !linha.ativa) {
          throw validacao('Dados inválidos', [
            { path: `reservaIds.${indice}`, message: 'Reserva não encontrada ou já liberada' },
          ])
        }
      })
      // Só os holds expirados precisam de vaga de novo; os válidos já estão contados.
      const expirados: Demanda[] = []
      reservaIds.forEach((id, indice) => {
        const l = porId.get(id)
        if (l && !l.vale) {
          expirados.push({
            indice,
            varianteId: l.variante_id,
            qtd: l.qtd,
            condicaoMinima: l.condicao_minima,
            retirada: l.retirada,
            devolucao: l.devolucao,
            inicio: l.inicio,
            fim: l.fim,
          })
        }
      })
      const recusas = await this.avaliar(tx, expirados)
      if (recusas.length > 0) {
        await this.registrarNegativas(tx, expirados, recusas, ctx)
        return { ok: false as const, recusas }
      }
      await tx.reserva.updateMany({
        where: { id: { in: [...reservaIds] }, ativa: true },
        data: { expiraEm: null },
      })
      const confirmadas = await tx.reserva.findMany({
        where: { id: { in: [...reservaIds] } },
        orderBy: { criadoEm: 'asc' },
      })
      return { ok: true as const, reservas: confirmadas.map(reservaParaSaida) }
    }, OPCOES_TRANSACAO)
  }

  /**
   * Libera reservas (cancelamento, expiração do pedido, devolução): deixam de contar na hora, e as
   * unidades alocadas a elas também. Idempotente: reserva já liberada fica como está.
   */
  async liberar(
    reservaIds: readonly string[],
    dados: { motivo: string; usuarioId?: string },
  ): Promise<{ liberadas: number }> {
    const motivo = dados.motivo.trim()
    if (motivo === '') {
      throw validacao('Dados inválidos', [{ path: 'motivo', message: 'Informe o motivo' }])
    }
    return this.prisma.$transaction(async (tx) => {
      const agora = new Date()
      const { count } = await tx.reserva.updateMany({
        where: { id: { in: [...reservaIds] }, ativa: true },
        data: {
          ativa: false,
          liberadaEm: agora,
          liberadaPorId: dados.usuarioId ?? null,
          motivoLiberacao: motivo,
        },
      })
      await tx.alocacaoUnidade.updateMany({
        where: { reservaId: { in: [...reservaIds] }, ativa: true },
        data: { ativa: false, liberadaEm: agora },
      })
      return { liberadas: count }
    })
  }

  private demandaDe(
    item: Pick<ItemReserva, 'varianteId' | 'qtd' | 'retirada' | 'devolucao' | 'condicaoMinima'>,
    variante: VarianteDaReserva,
    indice: number,
  ): Demanda {
    const periodo = periodoDeBloqueio(
      item.retirada,
      item.devolucao,
      variante.prepDias,
      variante.higienizacaoDias,
    )
    return {
      indice,
      varianteId: variante.id,
      qtd: item.qtd,
      condicaoMinima: condicaoMinimaEfetiva(
        item.condicaoMinima ?? null,
        variante.condicaoMinLocacao,
      ),
      retirada: item.retirada,
      devolucao: item.devolucao,
      ...periodo,
    }
  }

  /** Confere as demandas em ordem, contando as já aceitas na mesma chamada. */
  private async avaliar(tx: Db, demandas: readonly Demanda[]): Promise<Recusa[]> {
    if (demandas.length === 0) return []
    const ids = [...new Set(demandas.map((d) => d.varianteId))]
    const inicio = demandas.reduce(
      (m, d) => (d.inicio < m ? d.inicio : m),
      demandas[0]?.inicio ?? '',
    )
    const fim = demandas.reduce((m, d) => (d.fim > m ? d.fim : m), demandas[0]?.fim ?? '')
    const [capacidade, existentes] = await Promise.all([
      capacidadePorVariante(tx, ids),
      reservasQueContam(tx, ids, inicio, fim),
    ])
    const aceitas: ReservaDaVariante[] = []
    const recusas: Recusa[] = []
    for (const d of demandas) {
      const daVariante = [...existentes, ...aceitas].filter((r) => r.varianteId === d.varianteId)
      const avaliacao = avaliarDemanda(capacidade.get(d.varianteId) ?? {}, daVariante, d)
      if (avaliacao.cabe) {
        aceitas.push(d)
      } else {
        recusas.push({
          indice: d.indice,
          varianteId: d.varianteId,
          qtd: d.qtd,
          livre: avaliacao.livre,
          diaFalta: avaliacao.diaFalta ?? d.inicio,
        })
      }
    }
    return recusas
  }

  private async registrarNegativas(
    tx: Db,
    demandas: readonly Demanda[],
    recusas: readonly Recusa[],
    ctx: Required<Pick<ContextoReserva, 'origemRef'>> & ContextoReserva,
  ): Promise<void> {
    const porIndice = new Map(demandas.map((d) => [d.indice, d]))
    await tx.demandaNegada.createMany({
      data: recusas.map((r) => {
        const d = porIndice.get(r.indice)
        if (!d) throw new Error('recusa sem demanda')
        return {
          varianteId: d.varianteId,
          qtd: d.qtd,
          condicaoMinima: d.condicaoMinima,
          retirada: comoData(d.retirada),
          devolucao: comoData(d.devolucao),
          inicio: comoData(d.inicio),
          fim: comoData(d.fim),
          livre: r.livre,
          diaFalta: comoData(r.diaFalta),
          origemRef: ctx.origemRef,
          usuarioId: ctx.usuarioId ?? null,
        }
      }),
    })
  }

  private async carregarVariantes(
    db: Db | PrismaService,
    ids: readonly string[],
  ): Promise<Map<string, VarianteDaReserva>> {
    const linhas = await db.variante.findMany({
      where: { id: { in: [...ids] } },
      select: {
        id: true,
        cor: true,
        ativo: true,
        tamanho: { select: { rotulo: true } },
        modelo: {
          select: {
            nome: true,
            ativo: true,
            tipoPeca: {
              select: {
                ativo: true,
                prepDias: true,
                higienizacaoDias: true,
                condicaoMinLocacao: true,
              },
            },
          },
        },
      },
    })
    return new Map(
      linhas.map((v) => [
        v.id,
        {
          id: v.id,
          rotulo: rotuloVariante({ modelo: v.modelo.nome, tamanho: v.tamanho.rotulo, cor: v.cor }),
          ativa: v.ativo && v.modelo.ativo && v.modelo.tipoPeca.ativo,
          prepDias: v.modelo.tipoPeca.prepDias,
          higienizacaoDias: v.modelo.tipoPeca.higienizacaoDias,
          condicaoMinLocacao: v.modelo.tipoPeca.condicaoMinLocacao,
        },
      ]),
    )
  }
}

/** Valida com o schema e devolve 400 com os caminhos, com prefixo opcional. */
function analisar<S extends z.ZodType>(schema: S, bruto: unknown, prefixo?: string): z.output<S> {
  const resultado = schema.safeParse(bruto)
  if (!resultado.success) {
    throw validacao(
      'Dados inválidos',
      resultado.error.issues.map((p) => ({
        path: [prefixo, ...p.path.map(String)].filter((x) => x !== undefined).join('.'),
        message: p.message,
      })),
    )
  }
  return resultado.data
}

function conferirContexto(contexto: ContextoReserva): ContextoReserva & { origemRef: string } {
  const origemRef = contexto.origemRef.trim()
  if (origemRef === '') throw new Error('origemRef obrigatória na reserva')
  const hold = contexto.holdMinutos
  if (hold !== undefined && (!Number.isInteger(hold) || hold < 1 || hold > 24 * 60)) {
    throw new Error('holdMinutos deve ser um inteiro de 1 a 1440')
  }
  return { ...contexto, origemRef }
}

/**
 * Primeira coisa da transação (§2.4 do plano): uma trava consultiva por variante, em ordem de id,
 * para duas reservas de várias variantes nunca se travarem em ordem cruzada. Em READ COMMITTED,
 * cada leitura depois da trava já vê o que a transação anterior confirmou.
 */
async function travarVariantes(tx: Db, varianteIds: readonly string[]): Promise<string[]> {
  const ids = [...new Set(varianteIds)].sort()
  for (const id of ids) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`becas:reserva:${id}`}, 0))`
  }
  return ids
}

/** `now() + holdMinutos` pelo relógio do banco, o mesmo que decide a expiração. */
async function expiracao(tx: Db, holdMinutos: number | undefined): Promise<Date | null> {
  if (holdMinutos === undefined) return null
  const [linha] = await tx.$queryRaw<{ expira: Date }[]>`
    SELECT now() + make_interval(mins => ${holdMinutos}::int) AS expira`
  if (!linha) throw new Error('relógio do banco indisponível')
  return linha.expira
}

function somarAtende(pecas: PecasPorCondicao, minima: Condicao): number {
  let total = 0
  for (const [condicao, qtd] of Object.entries(pecas) as [Condicao, number][]) {
    if (condicaoAtende(condicao, minima)) total += qtd
  }
  return total
}

function reservaParaSaida(r: {
  id: string
  varianteId: string
  qtd: number
  condicaoMinima: Condicao
  retirada: Date
  devolucao: Date
  inicio: Date
  fim: Date
  expiraEm: Date | null
  origemRef: string
}): ReservaCriada {
  return {
    id: r.id,
    varianteId: r.varianteId,
    qtd: r.qtd,
    condicaoMinima: r.condicaoMinima,
    retirada: deData(r.retirada),
    devolucao: deData(r.devolucao),
    inicio: deData(r.inicio),
    fim: deData(r.fim),
    expiraEm: r.expiraEm?.toISOString() ?? null,
    origemRef: r.origemRef,
  }
}

function conflitoDeVaga(recusas: readonly Recusa[]) {
  const formatar = (data: string) => data.split('-').reverse().join('/')
  return conflito(
    'Sem disponibilidade para parte dos itens',
    recusas.map((r) => ({
      path: `itens.${r.indice}.qtd`,
      message: `Sem vaga em ${formatar(r.diaFalta)}: cabem ${r.livre} de ${r.qtd}`,
    })),
  )
}

/** Exposto para testes e para a F6 (padrão do hold). */
export const HOLD_MINUTOS_PADRAO = LIMITES_RESERVA.holdMinutosPadrao
