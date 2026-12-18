import { Injectable } from '@nestjs/common'
import {
  CONDICOES,
  FAIXAS_FILA,
  FUSO,
  MESES_PADRAO_BLOCO,
  ORIGENS_PERDA,
  STATUS_DO_RECORTE,
  caminhoDoLocal,
  condicaoAtende,
  faixaDaFila,
  hojeNoFuso,
  rotuloCaminho,
  type BlocoAcuracidade,
  type BlocoCondicao,
  type BlocoEnvelhecimento,
  type BlocoFila,
  type BlocoParadas,
  type BlocoPerdas,
  type BlocoTamanhos,
  type BlocoValor,
  type Condicao,
  type MotivoBaixa,
  type OrigemPerda,
  type ResumoEstoque,
  type StatusUnidade,
} from '@becas/shared'
import { SELECAO_LOCAL, mapaDeNos, type Db, type LinhaLocal } from '../almoxarifado/mapeadores'
import { contarPendentesDeReavaliacao } from '../almoxarifado/reavaliacao'
import { carregarEstoqueAgregado, paraNumero } from '../composicao/estoque-agregado'
import { Prisma } from '../generated/prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { situacaoDosMinimos, soAlertas } from './minimos'

/** Listas por peça (paradas, fila) mostram no máximo isto; a amostra diz o total. */
export const MAX_LINHAS_LISTA = 500

const DIA_MS = 86_400_000

type PorCondicao = Record<Condicao, number>

function porCondicaoVazio(): PorCondicao {
  return Object.fromEntries(CONDICOES.map((c) => [c, 0])) as PorCondicao
}

/** Uma casa decimal, em pontos percentuais. */
function percentual(parte: number, total: number): number {
  return total <= 0 ? 0 : Math.round((parte / total) * 1000) / 10
}

const RELOGIO_DO_FUSO = new Intl.DateTimeFormat('en-US', {
  timeZone: FUSO,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

/**
 * `agora` menos `meses` meses no relógio do fuso: 31/03 menos 1 mês é 28/02 (ou 29), não 03/03
 * (F3-REV-18). O deslocamento do fuso é o de `agora` (America/Fortaleza não tem horário de verão).
 */
export function corteDeMeses(meses: number, agora: Date = new Date()): Date {
  const partes = new Map(RELOGIO_DO_FUSO.formatToParts(agora).map((p) => [p.type, p.value]))
  const n = (tipo: Intl.DateTimeFormatPartTypes) => Number(partes.get(tipo) ?? 0)
  const [ano, mes, dia, hora, minuto, segundo] = [
    n('year'),
    n('month') - 1,
    n('day'),
    n('hour'),
    n('minute'),
    n('second'),
  ]
  const ms = agora.getUTCMilliseconds()
  const deslocamento = Date.UTC(ano, mes, dia, hora, minuto, segundo, ms) - agora.getTime()
  const ultimoDia = new Date(Date.UTC(ano, mes - meses + 1, 0)).getUTCDate()
  const corte = Date.UTC(ano, mes - meses, Math.min(dia, ultimoDia), hora, minuto, segundo, ms)
  return new Date(corte - deslocamento)
}

/** Meses inteiros entre duas datas `YYYY-MM-DD` (a primeira antes da segunda). */
export function mesesEntre(de: string, ate: string): number {
  const [a1, m1, d1] = de.split('-').map(Number)
  const [a2, m2, d2] = ate.split('-').map(Number)
  if ([a1, m1, d1, a2, m2, d2].some((n) => n === undefined || Number.isNaN(n))) return 0
  const meses =
    ((a2 ?? 0) - (a1 ?? 0)) * 12 + ((m2 ?? 0) - (m1 ?? 0)) - ((d2 ?? 0) < (d1 ?? 0) ? 1 : 0)
  return Math.max(0, meses)
}

function plural(n: number, um: string, varios: string): string {
  return `${n} ${n === 1 ? um : varios}`
}

/** Custo médio ponderado (centavos por peça) das entradas com custo de cada variante. */
async function custoMedioPorVariante(db: Db): Promise<Map<string, number>> {
  const linhas = await db.$queryRaw<{ variante_id: string; total: bigint; qtd: bigint }[]>(
    Prisma.sql`SELECT variante_id, SUM(custo_unit::bigint * qtd)::bigint AS total,
        SUM(qtd)::bigint AS qtd
      FROM lote_item WHERE custo_unit IS NOT NULL AND qtd > 0
      GROUP BY variante_id`,
  )
  return new Map(
    linhas.map((l) => [l.variante_id, paraNumero(l.total) / Math.max(paraNumero(l.qtd), 1)]),
  )
}

/**
 * Painel de estoque (CONTEXT §3.1, §5.2 do plano da F3, D-101): SQL na hora da consulta, um
 * método por bloco, todo bloco com período e amostra escritos. Os blocos do acervo contam as
 * peças físicas (unidades fora de `EXTRAVIADA` e `BAIXADA`, `saldo` e `saldo_fora`), qualquer que
 * seja o ativo do catálogo; montáveis, alertas e curva de tamanhos seguem o ativo efetivo.
 */
@Injectable()
export class PainelService {
  constructor(private readonly prisma: PrismaService) {}

  // ---- resumo (cartões do painel e do Início) ----

  async resumo(comCusto: boolean): Promise<ResumoEstoque> {
    const [minimos, reavaliacoes, presos, contagens, pecas, valor] = await Promise.all([
      situacaoDosMinimos(this.prisma),
      contarPendentesDeReavaliacao(this.prisma),
      this.presos(),
      this.prisma.contagem.count({ where: { status: { in: ['ABERTA', 'EM_REVISAO'] } } }),
      this.pecasNoAcervo(),
      comCusto ? this.valor() : Promise.resolve(null),
    ])
    return {
      abaixoDoMinimo: soAlertas(minimos).length,
      reavaliacoesPendentes: reavaliacoes,
      presos,
      contagensAbertas: contagens,
      pecas,
      ...(valor === null
        ? {}
        : { valorAcervo: valor.totalCentavos, pecasSemCusto: valor.pecasSemCusto }),
    }
  }

  private async presos(): Promise<ResumoEstoque['presos']> {
    const [linha] = await this.prisma.$queryRaw<{ higienizacao: bigint; manutencao: bigint }[]>(
      Prisma.sql`SELECT
          (SELECT COUNT(*) FROM unidade WHERE status = 'HIGIENIZACAO')
            + (SELECT COALESCE(SUM(qtd), 0) FROM saldo_fora WHERE status = 'HIGIENIZACAO') AS higienizacao,
          (SELECT COUNT(*) FROM unidade WHERE status = 'MANUTENCAO')
            + (SELECT COALESCE(SUM(qtd), 0) FROM saldo_fora WHERE status = 'MANUTENCAO') AS manutencao`,
    )
    return {
      higienizacao: paraNumero(linha?.higienizacao ?? 0n),
      manutencao: paraNumero(linha?.manutencao ?? 0n),
    }
  }

  private async pecasNoAcervo(): Promise<number> {
    const [linha] = await this.prisma.$queryRaw<{ pecas: bigint }[]>(
      Prisma.sql`SELECT
          (SELECT COUNT(*) FROM unidade WHERE status NOT IN ('EXTRAVIADA', 'BAIXADA'))
            + (SELECT COALESCE(SUM(qtd), 0) FROM saldo)
            + (SELECT COALESCE(SUM(qtd), 0) FROM saldo_fora) AS pecas`,
    )
    return paraNumero(linha?.pecas ?? 0n)
  }

  /** Peças físicas do acervo por variante e condição, com o tipo (unidades vivas, saldo e fora). */
  private async acervoPorVariante(): Promise<
    { varianteId: string; tipoId: string; tipoNome: string; condicao: Condicao; qtd: number }[]
  > {
    const linhas = await this.prisma.$queryRaw<
      { variante_id: string; tipo_id: string; tipo_nome: string; condicao: Condicao; qtd: bigint }[]
    >(
      Prisma.sql`WITH fontes AS (
          SELECT variante_id, condicao, COUNT(*)::bigint AS qtd FROM unidade
            WHERE status NOT IN ('EXTRAVIADA', 'BAIXADA') GROUP BY variante_id, condicao
          UNION ALL
          SELECT variante_id, condicao, SUM(qtd)::bigint FROM saldo WHERE qtd > 0
            GROUP BY variante_id, condicao
          UNION ALL
          SELECT variante_id, condicao, SUM(qtd)::bigint FROM saldo_fora WHERE qtd > 0
            GROUP BY variante_id, condicao
        )
        SELECT f.variante_id, t.id AS tipo_id, t.nome AS tipo_nome, f.condicao::text AS condicao,
            SUM(f.qtd)::bigint AS qtd
          FROM fontes f
          JOIN variante v ON v.id = f.variante_id
          JOIN modelo m ON m.id = v.modelo_id
          JOIN tipo_peca t ON t.id = m.tipo_peca_id
          GROUP BY f.variante_id, t.id, t.nome, f.condicao
          ORDER BY t.nome, t.id`,
    )
    return linhas.map((l) => ({
      varianteId: l.variante_id,
      tipoId: l.tipo_id,
      tipoNome: l.tipo_nome,
      condicao: l.condicao,
      qtd: paraNumero(l.qtd),
    }))
  }

  // ---- 3. distribuição por condição ----

  async condicao(): Promise<BlocoCondicao> {
    const acervo = await this.acervoPorVariante()
    const porTipo = new Map<string, BlocoCondicao['linhas'][number]>()
    const totais = porCondicaoVazio()
    for (const l of acervo) {
      let linha = porTipo.get(l.tipoId)
      if (!linha) {
        linha = {
          tipoPeca: { id: l.tipoId, nome: l.tipoNome },
          porCondicao: porCondicaoVazio(),
          total: 0,
        }
        porTipo.set(l.tipoId, linha)
      }
      linha.porCondicao[l.condicao] += l.qtd
      linha.total += l.qtd
      totais[l.condicao] += l.qtd
    }
    const pecas = CONDICOES.reduce((soma, c) => soma + totais[c], 0)
    return {
      periodo: null,
      amostra: { pecas, descricao: `${plural(pecas, 'peça', 'peças')} no acervo` },
      linhas: [...porTipo.values()],
      totais,
    }
  }

  // ---- 4. envelhecimento ----

  async envelhecimento(): Promise<BlocoEnvelhecimento> {
    const linhas = await this.prisma.$queryRaw<
      {
        lote_id: string
        lote_numero: number
        lote_data: Date
        modelo_id: string
        modelo_nome: string
        condicao: Condicao
        unidades: bigint
        usos: bigint
      }[]
    >(
      Prisma.sql`SELECT le.id AS lote_id, le.numero AS lote_numero, le.data AS lote_data,
          m.id AS modelo_id, m.nome AS modelo_nome, u.condicao::text AS condicao,
          COUNT(*)::bigint AS unidades, SUM(u.usos)::bigint AS usos
        FROM unidade u
        JOIN lote_item li ON li.id = u.lote_item_id
        JOIN lote_entrada le ON le.id = li.lote_id
        JOIN variante v ON v.id = u.variante_id
        JOIN modelo m ON m.id = v.modelo_id
        WHERE u.status NOT IN ('EXTRAVIADA', 'BAIXADA')
        GROUP BY le.id, le.numero, le.data, m.id, m.nome, u.condicao
        ORDER BY le.data, le.numero, m.nome, m.id`,
    )
    const hoje = hojeNoFuso()
    const grupos = new Map<string, BlocoEnvelhecimento['linhas'][number] & { usosTotal: number }>()
    for (const l of linhas) {
      const chave = `${l.lote_id}|${l.modelo_id}`
      const data = l.lote_data.toISOString().slice(0, 10)
      let g = grupos.get(chave)
      if (!g) {
        g = {
          lote: { id: l.lote_id, numero: l.lote_numero, data },
          modelo: { id: l.modelo_id, nome: l.modelo_nome },
          idadeMeses: mesesEntre(data, hoje),
          unidades: 0,
          porCondicao: porCondicaoVazio(),
          usosMedios: 0,
          usosTotal: 0,
        }
        grupos.set(chave, g)
      }
      const n = paraNumero(l.unidades)
      g.unidades += n
      g.porCondicao[l.condicao] += n
      g.usosTotal += paraNumero(l.usos)
    }
    const saida = [...grupos.values()].map(({ usosTotal, ...g }) => ({
      ...g,
      usosMedios: g.unidades === 0 ? 0 : Math.round((usosTotal / g.unidades) * 10) / 10,
    }))
    const unidades = saida.reduce((soma, g) => soma + g.unidades, 0)
    const primeiro = saida[0]?.lote.data ?? null
    return {
      periodo: primeiro === null ? null : { de: primeiro, ate: hoje },
      amostra: {
        pecas: unidades,
        descricao: `${plural(unidades, 'unidade', 'unidades')} no acervo, pela condição de hoje`,
      },
      linhas: saida,
    }
  }

  // ---- 7. curva de tamanhos ----

  async tamanhos(): Promise<BlocoTamanhos> {
    const tipos = await this.prisma.tipoPeca.findMany({
      where: { ativo: true },
      select: {
        id: true,
        nome: true,
        condicaoMinLocacao: true,
        grade: {
          select: {
            tamanhos: {
              select: { id: true, rotulo: true },
              orderBy: [{ ordem: 'asc' }, { id: 'asc' }],
            },
          },
        },
      },
      orderBy: [{ nomeChave: 'asc' }, { id: 'asc' }],
    })
    const comGrade = tipos.filter((t) => t.grade.tamanhos.length > 1)
    const linhas = await carregarEstoqueAgregado(
      this.prisma,
      comGrade.map((t) => t.id),
    )
    const acervo: readonly StatusUnidade[] = STATUS_DO_RECORTE.ACERVO
    const saida: BlocoTamanhos['tipos'] = comGrade.map((t) => {
      const aptas = new Map<string, number>()
      for (const l of linhas) {
        if (l.tipoPecaId !== t.id || !acervo.includes(l.status)) continue
        if (!condicaoAtende(l.condicao, t.condicaoMinLocacao)) continue
        aptas.set(l.tamanhoId, (aptas.get(l.tamanhoId) ?? 0) + l.qtd)
      }
      const total = t.grade.tamanhos.reduce((soma, tam) => soma + (aptas.get(tam.id) ?? 0), 0)
      return {
        tipoPeca: { id: t.id, nome: t.nome },
        total,
        tamanhos: t.grade.tamanhos.map((tam) => ({
          tamanho: tam,
          aptas: aptas.get(tam.id) ?? 0,
          parcela: percentual(aptas.get(tam.id) ?? 0, total),
        })),
      }
    })
    const pecas = saida.reduce((soma, t) => soma + t.total, 0)
    return {
      periodo: null,
      amostra: {
        pecas,
        descricao: `${plural(pecas, 'peça apta', 'peças aptas')} no acervo, em tipos com mais de um tamanho`,
      },
      tipos: saida,
    }
  }

  // ---- 8. valor do acervo (A M) ----

  async valor(): Promise<BlocoValor> {
    const [unidades, quantidades, custoMedio] = await Promise.all([
      this.prisma.$queryRaw<
        {
          tipo_id: string
          tipo_nome: string
          condicao: Condicao
          pecas: bigint
          centavos: bigint
          sem_custo: bigint
        }[]
      >(
        Prisma.sql`SELECT t.id AS tipo_id, t.nome AS tipo_nome, u.condicao::text AS condicao,
            COUNT(*)::bigint AS pecas, COALESCE(SUM(u.custo), 0)::bigint AS centavos,
            COUNT(*) FILTER (WHERE u.custo IS NULL)::bigint AS sem_custo
          FROM unidade u
          JOIN variante v ON v.id = u.variante_id
          JOIN modelo m ON m.id = v.modelo_id
          JOIN tipo_peca t ON t.id = m.tipo_peca_id
          WHERE u.status NOT IN ('EXTRAVIADA', 'BAIXADA')
          GROUP BY t.id, t.nome, u.condicao`,
      ),
      this.prisma.$queryRaw<
        {
          variante_id: string
          tipo_id: string
          tipo_nome: string
          condicao: Condicao
          qtd: bigint
        }[]
      >(
        Prisma.sql`WITH fontes AS (
            SELECT variante_id, condicao, qtd FROM saldo WHERE qtd > 0
            UNION ALL
            SELECT variante_id, condicao, qtd FROM saldo_fora WHERE qtd > 0
          )
          SELECT f.variante_id, t.id AS tipo_id, t.nome AS tipo_nome, f.condicao::text AS condicao,
              SUM(f.qtd)::bigint AS qtd
            FROM fontes f
            JOIN variante v ON v.id = f.variante_id
            JOIN modelo m ON m.id = v.modelo_id
            JOIN tipo_peca t ON t.id = m.tipo_peca_id
            GROUP BY f.variante_id, t.id, t.nome, f.condicao`,
      ),
      custoMedioPorVariante(this.prisma),
    ])
    const linhas = new Map<string, BlocoValor['linhas'][number]>()
    const linha = (tipoId: string, tipoNome: string, condicao: Condicao) => {
      const chave = `${tipoId}|${condicao}`
      let l = linhas.get(chave)
      if (!l) {
        l = {
          tipoPeca: { id: tipoId, nome: tipoNome },
          condicao,
          pecas: 0,
          centavos: 0,
          pecasSemCusto: 0,
        }
        linhas.set(chave, l)
      }
      return l
    }
    let semCusto = 0
    for (const u of unidades) {
      const l = linha(u.tipo_id, u.tipo_nome, u.condicao)
      l.pecas += paraNumero(u.pecas)
      l.centavos += paraNumero(u.centavos)
      l.pecasSemCusto += paraNumero(u.sem_custo)
      semCusto += paraNumero(u.sem_custo)
    }
    for (const q of quantidades) {
      const l = linha(q.tipo_id, q.tipo_nome, q.condicao)
      const qtd = paraNumero(q.qtd)
      l.pecas += qtd
      const medio = custoMedio.get(q.variante_id)
      if (medio === undefined) {
        semCusto += qtd
        l.pecasSemCusto += qtd
      } else l.centavos += Math.round(medio * qtd)
    }
    const ordem = new Map(CONDICOES.map((c, i) => [c, i]))
    const saida = [...linhas.values()].sort(
      (a, b) =>
        a.tipoPeca.nome.localeCompare(b.tipoPeca.nome, 'pt-BR') ||
        a.tipoPeca.id.localeCompare(b.tipoPeca.id) ||
        (ordem.get(a.condicao) ?? 0) - (ordem.get(b.condicao) ?? 0),
    )
    const pecas = saida.reduce((soma, l) => soma + l.pecas, 0)
    return {
      periodo: null,
      amostra: {
        pecas,
        descricao: `${plural(pecas, 'peça', 'peças')} no acervo; por quantidade, ao custo médio das entradas`,
      },
      linhas: saida,
      totalCentavos: saida.reduce((soma, l) => soma + l.centavos, 0),
      pecasSemCusto: semCusto,
    }
  }

  // ---- 9. peças paradas ----

  async paradas(meses: number = MESES_PADRAO_BLOCO.paradas): Promise<BlocoParadas> {
    const agora = new Date()
    const corte = corteDeMeses(meses, agora)
    const [unidades, saldos, locais] = await Promise.all([
      this.prisma.$queryRaw<
        {
          id: string
          codigo: string
          modelo: string
          tamanho: string
          cor: string
          local_id: string | null
          ultimo: Date
          total: bigint
        }[]
      >(
        Prisma.sql`WITH paradas AS (
            SELECT u.id, u.codigo, m.nome AS modelo, t.rotulo AS tamanho, v.cor, u.local_id,
                (SELECT MAX(mv.em) FROM movimento mv WHERE mv.unidade_id = u.id) AS ultimo
              FROM unidade u
              JOIN variante v ON v.id = u.variante_id
              JOIN modelo m ON m.id = v.modelo_id
              JOIN tamanho t ON t.id = v.tamanho_id
              WHERE u.status = 'DISPONIVEL'
          )
          SELECT *, COUNT(*) OVER ()::bigint AS total FROM paradas
            WHERE ultimo < ${corte}
            ORDER BY ultimo, codigo
            LIMIT ${MAX_LINHAS_LISTA}`,
      ),
      this.prisma.$queryRaw<
        {
          variante_id: string
          modelo: string
          tamanho: string
          cor: string
          qtd: bigint
          ultima_saida: Date | null
        }[]
      >(
        Prisma.sql`SELECT s.variante_id, m.nome AS modelo, t.rotulo AS tamanho, v.cor,
            SUM(s.qtd)::bigint AS qtd,
            (SELECT MAX(mv.em) FROM movimento mv
              WHERE mv.variante_id = s.variante_id AND mv.unidade_id IS NULL AND mv.tipo = 'SAIDA') AS ultima_saida
          FROM saldo s
          JOIN variante v ON v.id = s.variante_id
          JOIN modelo m ON m.id = v.modelo_id
          JOIN tamanho t ON t.id = v.tamanho_id
          WHERE s.qtd > 0
            AND NOT EXISTS (SELECT 1 FROM movimento mv WHERE mv.variante_id = s.variante_id
              AND mv.unidade_id IS NULL AND mv.tipo = 'SAIDA' AND mv.em >= ${corte})
            AND (SELECT MIN(mv.em) FROM movimento mv
              WHERE mv.variante_id = s.variante_id AND mv.unidade_id IS NULL) < ${corte}
          GROUP BY s.variante_id, m.nome, t.rotulo, v.cor
          ORDER BY ultima_saida NULLS FIRST, m.nome, s.variante_id`,
      ),
      this.prisma.local.findMany({ select: SELECAO_LOCAL }),
    ])
    const nos = mapaDeNos(locais)
    const totalUnidades = paraNumero(unidades[0]?.total ?? 0n)
    const pecasSaldo = saldos.reduce((soma, s) => soma + paraNumero(s.qtd), 0)
    const pecas = totalUnidades + pecasSaldo
    const corteTexto = hojeNoFuso(corte)
    const truncado =
      totalUnidades > unidades.length ? ` (lista com as ${unidades.length} mais antigas)` : ''
    return {
      periodo: { de: corteTexto, ate: hojeNoFuso(agora) },
      amostra: {
        pecas,
        // F3-REV-19: o saldo não guarda data por peça; a variante conta pela saída dela, desde o
        // primeiro movimento, mesmo que parte das peças tenha entrado depois
        descricao: `${plural(pecas, 'peça', 'peças')} sem movimento desde ${corteTexto.split('-').reverse().join('/')}${truncado}${pecasSaldo > 0 ? '; por quantidade, a data é da variante, não de cada peça' : ''}`,
      },
      meses,
      unidades: unidades.map((u) => ({
        id: u.id,
        codigo: u.codigo,
        rotulo: `${u.modelo} ${u.tamanho} ${u.cor}`,
        local:
          u.local_id === null
            ? null
            : { id: u.local_id, caminho: rotuloCaminho(caminhoDoLocal(u.local_id, nos)) },
        ultimoMovimentoEm: u.ultimo.toISOString(),
      })),
      saldos: saldos.map((s) => ({
        variante: { id: s.variante_id, rotulo: `${s.modelo} ${s.tamanho} ${s.cor}` },
        qtd: paraNumero(s.qtd),
        ultimaSaidaEm: s.ultima_saida?.toISOString() ?? null,
      })),
    }
  }

  // ---- 10. fila de higienização e manutenção ----

  async fila(): Promise<BlocoFila> {
    const agora = Date.now()
    const [unidades, fora] = await Promise.all([
      this.prisma.$queryRaw<
        {
          id: string
          codigo: string
          modelo: string
          tamanho: string
          cor: string
          status: 'HIGIENIZACAO' | 'MANUTENCAO'
          desde: Date | null
        }[]
      >(
        Prisma.sql`SELECT u.id, u.codigo, m.nome AS modelo, t.rotulo AS tamanho, v.cor,
            u.status::text AS status,
            (SELECT MAX(mv.em) FROM movimento mv
              WHERE mv.unidade_id = u.id AND mv.status_para = u.status
                -- só a entrada no status: mudar a condição lá dentro não zera os dias (F3-REV-11)
                AND mv.status_de IS DISTINCT FROM mv.status_para) AS desde
          FROM unidade u
          JOIN variante v ON v.id = u.variante_id
          JOIN modelo m ON m.id = v.modelo_id
          JOIN tamanho t ON t.id = v.tamanho_id
          WHERE u.status IN ('HIGIENIZACAO', 'MANUTENCAO')
          ORDER BY desde NULLS FIRST, u.codigo`,
      ),
      this.prisma.$queryRaw<{ higienizacao: bigint; manutencao: bigint }[]>(
        Prisma.sql`SELECT
            COALESCE(SUM(qtd) FILTER (WHERE status = 'HIGIENIZACAO'), 0)::bigint AS higienizacao,
            COALESCE(SUM(qtd) FILTER (WHERE status = 'MANUTENCAO'), 0)::bigint AS manutencao
          FROM saldo_fora`,
      ),
    ])
    const faixas = FAIXAS_FILA.map((faixa) => ({ faixa, higienizacao: 0, manutencao: 0 }))
    const lista = unidades.map((u) => {
      const dias =
        u.desde === null ? 0 : Math.max(0, Math.floor((agora - u.desde.getTime()) / DIA_MS))
      const faixa = faixas.find((f) => f.faixa === faixaDaFila(dias))
      if (faixa) {
        if (u.status === 'HIGIENIZACAO') faixa.higienizacao += 1
        else faixa.manutencao += 1
      }
      return {
        id: u.id,
        codigo: u.codigo,
        rotulo: `${u.modelo} ${u.tamanho} ${u.cor}`,
        status: u.status,
        dias,
      }
    })
    // a mais antiga primeiro
    lista.sort((a, b) => b.dias - a.dias || a.codigo.localeCompare(b.codigo))
    const porQuantidade = {
      higienizacao: paraNumero(fora[0]?.higienizacao ?? 0n),
      manutencao: paraNumero(fora[0]?.manutencao ?? 0n),
    }
    const pecas = lista.length + porQuantidade.higienizacao + porQuantidade.manutencao
    return {
      periodo: null,
      amostra: {
        pecas,
        descricao: `${plural(pecas, 'peça', 'peças')} em higienização ou manutenção; dias só das unidades`,
      },
      faixas,
      unidades: lista.slice(0, MAX_LINHAS_LISTA),
      pecasPorQuantidade: porQuantidade,
    }
  }

  // ---- 11. acuracidade de inventário ----

  async acuracidade(meses: number = MESES_PADRAO_BLOCO.acuracidade): Promise<BlocoAcuracidade> {
    const agora = new Date()
    const corte = corteDeMeses(meses, agora)
    const contagens = await this.prisma.contagem.findMany({
      where: { status: 'APROVADA', aprovadaEm: { gte: corte } },
      select: { id: true, numero: true, aprovadaEm: true },
      orderBy: [{ aprovadaEm: 'asc' }, { numero: 'asc' }],
    })
    const [itens, locais] = await Promise.all([
      contagens.length === 0
        ? Promise.resolve([])
        : this.prisma.contagemItem.findMany({
            where: { contagemId: { in: contagens.map((c) => c.id) } },
            select: {
              contagemId: true,
              situacao: true,
              divergencia: true,
              qtdSistemaFinal: true,
              localId: true,
              localContadoId: true,
              variante: {
                select: { modelo: { select: { tipoPeca: { select: { id: true, nome: true } } } } },
              },
            },
          }),
      this.prisma.local.findMany({ select: SELECAO_LOCAL }),
    ])
    const porId = new Map(locais.map((l) => [l.id, l]))
    const nos = mapaDeNos(locais)
    const raiz = (id: string | null): LinhaLocal | null => {
      if (id === null) return null
      let atual = porId.get(id)
      const vistos = new Set<string>()
      while (atual?.paiId != null && !vistos.has(atual.id)) {
        vistos.add(atual.id)
        atual = porId.get(atual.paiId) ?? atual
        if (vistos.has(atual.id)) break
      }
      return atual ?? null
    }

    interface Parcial {
      itens: number
      divergentes: number
      somaAbs: number
      somaSistema: number
    }
    const vazio = (): Parcial => ({ itens: 0, divergentes: 0, somaAbs: 0, somaSistema: 0 })
    const somar = (p: Parcial, i: (typeof itens)[number]) => {
      p.itens += 1
      if (i.situacao === 'FALTA' || i.situacao === 'SOBRA' || i.situacao === 'LOCAL') {
        p.divergentes += 1
      }
      // ALTERADO não tem conta confiável (divergência nula): fica fora da acuracidade
      if (i.situacao !== 'ALTERADO' && i.divergencia !== null) {
        p.somaAbs += Math.abs(i.divergencia)
        p.somaSistema += i.qtdSistemaFinal ?? 0
      }
    }
    const fechar = (p: Parcial) => ({
      itens: p.itens,
      divergentes: p.divergentes,
      acuracidade: Math.max(
        0,
        Math.round((1 - p.somaAbs / Math.max(p.somaSistema, 1)) * 1000) / 10,
      ),
    })

    const saida: BlocoAcuracidade['contagens'] = contagens.map((c) => {
      const total = vazio()
      let estaveis = 0
      const porLocal = new Map<string, { local: LinhaLocal; p: Parcial }>()
      const porTipo = new Map<string, { tipo: { id: string; nome: string }; p: Parcial }>()
      for (const i of itens) {
        if (i.contagemId !== c.id) continue
        somar(total, i)
        if (i.situacao !== 'ALTERADO') estaveis += 1
        const r = raiz(i.localContadoId ?? i.localId)
        if (r) {
          const g = porLocal.get(r.id) ?? { local: r, p: vazio() }
          somar(g.p, i)
          porLocal.set(r.id, g)
        }
        const tipo = i.variante.modelo.tipoPeca
        const t = porTipo.get(tipo.id) ?? { tipo, p: vazio() }
        somar(t.p, i)
        porTipo.set(tipo.id, t)
      }
      return {
        contagem: { id: c.id, numero: c.numero, aprovadaEm: (c.aprovadaEm ?? agora).toISOString() },
        estaveis,
        ...fechar(total),
        porLocal: [...porLocal.values()]
          .sort((a, b) => a.local.nome.localeCompare(b.local.nome, 'pt-BR'))
          .map((g) => ({
            local: { id: g.local.id, caminho: rotuloCaminho(caminhoDoLocal(g.local.id, nos)) },
            ...fechar(g.p),
          })),
        porTipo: [...porTipo.values()]
          .sort((a, b) => a.tipo.nome.localeCompare(b.tipo.nome, 'pt-BR'))
          .map((t) => ({ tipoPeca: t.tipo, ...fechar(t.p) })),
      }
    })
    const pecas = saida.reduce((soma, c) => soma + c.itens, 0)
    return {
      periodo: { de: hojeNoFuso(corte), ate: hojeNoFuso(agora) },
      amostra: {
        pecas,
        descricao: `${plural(saida.length, 'contagem aprovada', 'contagens aprovadas')}, ${plural(pecas, 'item', 'itens')}`,
      },
      contagens: saida,
    }
  }

  // ---- 12. perdas e baixas ----

  async perdas(meses: number = MESES_PADRAO_BLOCO.perdas, comCusto: boolean): Promise<BlocoPerdas> {
    const agora = new Date()
    const corte = corteDeMeses(meses, agora)
    const [linhas, custoMedio] = await Promise.all([
      this.prisma.$queryRaw<
        {
          modelo_id: string
          modelo_nome: string
          origem: OrigemPerda
          motivo_baixa: MotivoBaixa | null
          variante_id: string
          qtd: bigint
          custo_unidades: bigint | null
          qtd_sem_unidade: bigint
        }[]
      >(
        Prisma.sql`SELECT m.id AS modelo_id, m.nome AS modelo_nome,
            CASE WHEN mv.tipo = 'BAIXA' THEN 'BAIXA'
                 WHEN mv.tipo = 'EXTRAVIO' THEN 'EXTRAVIO'
                 ELSE 'FALTA_INVENTARIO' END AS origem,
            mv.motivo_baixa::text AS motivo_baixa, mv.variante_id,
            SUM(mv.qtd)::bigint AS qtd,
            SUM(u.custo)::bigint AS custo_unidades,
            COALESCE(SUM(mv.qtd) FILTER (WHERE mv.unidade_id IS NULL), 0)::bigint AS qtd_sem_unidade
          FROM movimento mv
          JOIN variante v ON v.id = mv.variante_id
          JOIN modelo m ON m.id = v.modelo_id
          LEFT JOIN unidade u ON u.id = mv.unidade_id
          WHERE mv.em >= ${corte}
            -- a baixa de uma peça já extraviada não é perda nova: ela já contou no extravio ou na
            -- falta de inventário (F3-REV-12)
            AND NOT (mv.tipo = 'BAIXA' AND mv.status_de = 'EXTRAVIADA')
            AND (mv.tipo IN ('BAIXA', 'EXTRAVIO')
              OR (mv.tipo = 'AJUSTE_INVENTARIO' AND mv.status_para = 'EXTRAVIADA'))
          GROUP BY m.id, m.nome, 3, mv.motivo_baixa, mv.variante_id`,
      ),
      comCusto ? custoMedioPorVariante(this.prisma) : Promise.resolve(new Map<string, number>()),
    ])
    interface Grupo {
      modelo: { id: string; nome: string }
      origem: OrigemPerda
      motivoBaixa: MotivoBaixa | null
      qtd: number
      custo: number
      temCusto: boolean
    }
    const grupos = new Map<string, Grupo>()
    for (const l of linhas) {
      const chave = `${l.modelo_id}|${l.origem}|${l.motivo_baixa ?? ''}`
      const g = grupos.get(chave) ?? {
        modelo: { id: l.modelo_id, nome: l.modelo_nome },
        origem: l.origem,
        motivoBaixa: l.motivo_baixa,
        qtd: 0,
        custo: 0,
        temCusto: false,
      }
      g.qtd += paraNumero(l.qtd)
      if (l.custo_unidades !== null) {
        g.custo += paraNumero(l.custo_unidades)
        g.temCusto = true
      }
      const semUnidade = paraNumero(l.qtd_sem_unidade)
      const medio = custoMedio.get(l.variante_id)
      if (semUnidade > 0 && medio !== undefined) {
        g.custo += Math.round(medio * semUnidade)
        g.temCusto = true
      }
      grupos.set(chave, g)
    }
    const ordemOrigem = new Map(ORIGENS_PERDA.map((o, i) => [o, i]))
    const saida = [...grupos.values()]
      .sort(
        (a, b) =>
          a.modelo.nome.localeCompare(b.modelo.nome, 'pt-BR') ||
          a.modelo.id.localeCompare(b.modelo.id) ||
          (ordemOrigem.get(a.origem) ?? 0) - (ordemOrigem.get(b.origem) ?? 0) ||
          (a.motivoBaixa ?? '').localeCompare(b.motivoBaixa ?? ''),
      )
      .map((g) => ({
        modelo: g.modelo,
        origem: g.origem,
        motivoBaixa: g.motivoBaixa,
        qtd: g.qtd,
        ...(comCusto ? { custo: g.temCusto ? g.custo : null } : {}),
      }))
    const pecas = saida.reduce((soma, l) => soma + l.qtd, 0)
    return {
      periodo: { de: hojeNoFuso(corte), ate: hojeNoFuso(agora) },
      amostra: {
        pecas,
        descricao: `${plural(pecas, 'peça perdida', 'peças perdidas')} (baixa, extravio e falta de inventário)`,
      },
      linhas: saida,
    }
  }
}
