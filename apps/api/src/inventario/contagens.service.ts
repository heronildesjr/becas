import { Injectable } from '@nestjs/common'
import {
  MAX_BALDES_NO_RETRATO,
  ROTULO_CONDICAO,
  ROTULO_SITUACAO_ITEM,
  SITUACOES_ITEM,
  gerarCsv,
  MAX_UNIDADES_NO_RETRATO,
  ROTULO_STATUS_CONTAGEM,
  chaveTexto,
  recusaDaLeitura,
  resumoVazio,
  type AbrirContagemInput,
  type CancelarContagemInput,
  type Contagem,
  type ContagemResumo,
  type DetalheErro,
  type EncerrarContagemInput,
  type ItemContagem,
  type LeiturasInput,
  type ListarContagensQuery,
  type ListarItensContagemQuery,
  type Paginado,
  type ProgressoContagem,
  type QuantidadesInput,
  type RemoverLeiturasInput,
  type ResultadoLeituras,
  type SituacaoItem,
  type StatusContagem,
} from '@becas/shared'
import { SELECAO_LOCAL, ativoEfetivo, type Db } from '../almoxarifado/mapeadores'
import { conflito, naoEncontrado, validacao } from '../comum/erro-api'
import { montarPaginado, saltar } from '../comum/paginacao'
import { transacionarSerializavel, type OpcoesTransacao } from '../comum/transacao'
import { uuidV7 } from '../comum/uuid-v7'
import { Prisma } from '../generated/prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { classificarContagem } from './classificacao'
import {
  SELECAO_CONTAGEM,
  SELECAO_ITEM,
  caminhos,
  ehCegaAberta,
  erroDeStatus,
  itemParaApi,
  type LinhaContagem,
  type LinhaItem,
} from './mapeadores'
import {
  chaveDoBaldeContado,
  lerRetrato,
  locaisComAncestrais,
  ramoDoLocal,
  seqAtual,
  tamanhoDoRetrato,
  travarBaldesParaLeitura,
  travarUnidadesParaLeitura,
} from './retrato'

/** Ordem dos grupos no relatório: o que pede ação primeiro, o que confere por último. */
const ORDEM_RELATORIO: readonly SituacaoItem[] = [
  'FALTA',
  'SOBRA',
  'LOCAL',
  'ALTERADO',
  'PENDENCIA',
  'OK',
]

/** Escritas da contagem (D-065): serializável com nova tentativa. Abrir lê o retrato: 30 s. */
const OPCOES_ESCRITA: OpcoesTransacao = { tentativas: 4, timeoutMs: 10_000, esperaMaximaMs: 5_000 }
const OPCOES_ABRIR: OpcoesTransacao = { tentativas: 4, timeoutMs: 30_000, esperaMaximaMs: 10_000 }

interface LinhaTrava {
  id: string
  numero: number
  status: StatusContagem
  cega: boolean
  local_id: string | null
  tipo_peca_id: string | null
  seq_abertura: number
}

/**
 * Lê a contagem com trava de linha: `FOR SHARE` para contar (várias leituras em paralelo),
 * `FOR UPDATE` para mudar o estado (encerrar, reabrir, cancelar, aprovar). Sem a contagem, 404.
 */
export async function travarContagem(
  db: Db,
  id: string,
  modo: 'compartilhada' | 'exclusiva',
): Promise<LinhaTrava> {
  const trava = modo === 'compartilhada' ? Prisma.sql`FOR SHARE` : Prisma.sql`FOR UPDATE`
  const [linha] = await db.$queryRaw<LinhaTrava[]>(
    Prisma.sql`SELECT id, numero, status::text AS status, cega, local_id, tipo_peca_id, seq_abertura
      FROM contagem WHERE id = ${id}::uuid ${trava}`,
  )
  if (!linha) throw naoEncontrado('Contagem não encontrada')
  return linha
}

/** Locais do escopo congelado; nulo quando a contagem é só por tipo. */
async function locaisDoEscopo(db: Db, contagem: LinhaTrava): Promise<Set<string> | null> {
  if (contagem.local_id === null) return null
  const linhas = await db.contagemLocal.findMany({
    where: { contagemId: contagem.id },
    select: { localId: true },
  })
  return new Set(linhas.map((l) => l.localId))
}

interface ContagemDoProgresso {
  lidas: number
  baldes_contados: number
  esperadas_lidas: number
  baldes_esperados_contados: number
  unidades_encontradas: number
  baldes_encontrados: number
  encontrados: number
  unidades_esperadas: number
  baldes_esperados: number
  divergencias: number
}

async function progressoDe(
  db: Db,
  ids: readonly string[],
): Promise<Map<string, ContagemDoProgresso>> {
  if (ids.length === 0) return new Map()
  const linhas = await db.$queryRaw<(ContagemDoProgresso & { contagem_id: string })[]>(
    Prisma.sql`SELECT contagem_id,
        COUNT(*) FILTER (WHERE unidade_id IS NOT NULL AND qtd_contada = 1)::int AS lidas,
        COUNT(*) FILTER (WHERE unidade_id IS NULL AND qtd_contada IS NOT NULL)::int AS baldes_contados,
        COUNT(*) FILTER (WHERE unidade_id IS NOT NULL AND origem = 'ESPERADO' AND qtd_contada = 1)::int AS esperadas_lidas,
        COUNT(*) FILTER (WHERE unidade_id IS NULL AND origem = 'ESPERADO' AND qtd_contada IS NOT NULL)::int AS baldes_esperados_contados,
        COUNT(*) FILTER (WHERE unidade_id IS NOT NULL AND origem = 'ENCONTRADO')::int AS unidades_encontradas,
        COUNT(*) FILTER (WHERE unidade_id IS NULL AND origem = 'ENCONTRADO')::int AS baldes_encontrados,
        COUNT(*) FILTER (WHERE origem = 'ENCONTRADO')::int AS encontrados,
        COUNT(*) FILTER (WHERE unidade_id IS NOT NULL AND origem = 'ESPERADO')::int AS unidades_esperadas,
        COUNT(*) FILTER (WHERE unidade_id IS NULL AND origem = 'ESPERADO')::int AS baldes_esperados,
        COUNT(*) FILTER (WHERE situacao IS NOT NULL AND situacao <> 'OK')::int AS divergencias
      FROM contagem_item WHERE contagem_id = ANY(${[...ids]}::uuid[])
      GROUP BY contagem_id`,
  )
  return new Map(linhas.map((l) => [l.contagem_id, l]))
}

function progressoParaApi(
  p: ContagemDoProgresso | undefined,
  cegaAberta: boolean,
): ProgressoContagem {
  const base = {
    unidadesLidas: p?.lidas ?? 0,
    baldesContados: p?.baldes_contados ?? 0,
  }
  // na cega aberta, quantas leituras não estavam no retrato também é número do sistema (F3-REV-04)
  if (cegaAberta) return base
  return {
    ...base,
    encontrados: p?.encontrados ?? 0,
    unidadesEsperadas: p?.unidades_esperadas ?? 0,
    baldesEsperados: p?.baldes_esperados ?? 0,
    // o progresso de "terminei?" só conta o que era esperado; o encontrado fica à parte
    // (F3-INVENTARIO-01)
    unidadesEsperadasLidas: p?.esperadas_lidas ?? 0,
    baldesEsperadosContados: p?.baldes_esperados_contados ?? 0,
    unidadesEncontradas: p?.unidades_encontradas ?? 0,
    baldesEncontrados: p?.baldes_encontrados ?? 0,
  }
}

/** Contagem que ainda não terminou e não está cega: a situação sai da classificação ao vivo. */
function classificaAoVivo(contagem: { status: StatusContagem; cega: boolean }): boolean {
  return contagem.status === 'EM_REVISAO' || (contagem.status === 'ABERTA' && !contagem.cega)
}

@Injectable()
export class ContagensService {
  constructor(private readonly prisma: PrismaService) {}

  // ---- leitura ----

  async listar(query: ListarContagensQuery): Promise<Paginado<ContagemResumo>> {
    const busca = query.q.trim()
    const numero = /^\d+$/.test(busca) ? Number(busca) : null
    const chave = chaveTexto(busca)
    const where: Prisma.ContagemWhereInput = {
      ...(query.status === undefined ? {} : { status: query.status }),
      ...(busca === ''
        ? {}
        : numero !== null
          ? { numero }
          : {
              OR: [
                { local: { nomeChave: { contains: chave } } },
                { tipoPeca: { nomeChave: { contains: chave } } },
              ],
            }),
    }
    const campo = query.sort === 'abertaEm' ? 'abertaEm' : 'numero'
    const ordem = query.sort === undefined ? 'desc' : query.order
    const [total, linhas] = await Promise.all([
      this.prisma.contagem.count({ where }),
      this.prisma.contagem.findMany({
        where,
        select: SELECAO_CONTAGEM,
        orderBy: [{ [campo]: ordem }, { id: 'asc' }],
        skip: saltar(query),
        take: query.pageSize,
      }),
    ])
    const [locais, progresso] = await Promise.all([
      this.prisma.local.findMany({ select: SELECAO_LOCAL }),
      progressoDe(
        this.prisma,
        linhas.map((l) => l.id),
      ),
    ])
    const local = caminhos(locais)
    return montarPaginado(
      query,
      total,
      linhas.map((l) => {
        const cega = ehCegaAberta(l)
        const p = progresso.get(l.id)
        return {
          ...this.resumoBase(l, local),
          ...(cega ? {} : { progresso: progressoParaApi(p, false) }),
          ...(l.status === 'APROVADA' ? { divergencias: p?.divergencias ?? 0 } : {}),
        }
      }),
    )
  }

  async buscar(id: string): Promise<Contagem> {
    const linha = await this.prisma.contagem.findUnique({ where: { id }, select: SELECAO_CONTAGEM })
    if (!linha) throw naoEncontrado('Contagem não encontrada')
    const [locais, progresso] = await Promise.all([
      this.prisma.local.findMany({ select: SELECAO_LOCAL }),
      progressoDe(this.prisma, [id]),
    ])
    const cega = ehCegaAberta(linha)
    const p = progresso.get(id)
    let resumo: Record<SituacaoItem, number> | undefined
    if (linha.status === 'APROVADA') {
      resumo = resumoVazio()
      const grupos = await this.prisma.contagemItem.groupBy({
        by: ['situacao'],
        where: { contagemId: id },
        _count: { _all: true },
      })
      for (const g of grupos) if (g.situacao !== null) resumo[g.situacao] = g._count._all
    } else if (classificaAoVivo(linha)) {
      const itens = await this.prisma.contagemItem.findMany({
        where: { contagemId: id },
        select: SELECAO_ITEM,
      })
      const { porItem } = await classificarContagem(this.prisma, linha, itens)
      resumo = resumoVazio()
      for (const c of porItem.values()) resumo[c.situacao] += 1
    }
    return {
      ...this.resumoBase(linha, caminhos(locais)),
      ...(p?.divergencias !== undefined && linha.status === 'APROVADA'
        ? { divergencias: p.divergencias }
        : {}),
      progresso: progressoParaApi(p, cega),
      ...(resumo === undefined ? {} : { resumo }),
      obs: linha.obs,
      encerradaEm: linha.encerradaEm?.toISOString() ?? null,
      aprovadaEm: linha.aprovadaEm?.toISOString() ?? null,
      aprovadaPor: linha.aprovadaPor,
      canceladaEm: linha.canceladaEm?.toISOString() ?? null,
      canceladaPor: linha.canceladaPor,
      motivoCancelamento: linha.motivoCancelamento,
      operacaoAjusteId: linha.operacaoAjusteId,
    }
  }

  async listarItens(id: string, query: ListarItensContagemQuery): Promise<Paginado<ItemContagem>> {
    const contagem = await this.prisma.contagem.findUnique({
      where: { id },
      select: SELECAO_CONTAGEM,
    })
    if (!contagem) throw naoEncontrado('Contagem não encontrada')
    const cega = ehCegaAberta(contagem)
    if (cega && query.situacao !== undefined) {
      throw validacao('Dados inválidos', [
        {
          path: 'situacao',
          message: 'Contagem cega: a situação aparece depois do encerramento',
        },
      ])
    }
    const busca = query.q.trim()
    const condicoes: Prisma.ContagemItemWhereInput[] = []
    // cega e aberta: só os baldes a contar e o que já foi lido, nunca unidade esperada não lida
    if (cega) condicoes.push({ OR: [{ unidadeId: null }, { qtdContada: { not: null } }] })
    if (query.rastreio !== undefined) {
      condicoes.push({ variante: { modelo: { tipoPeca: { rastreio: query.rastreio } } } })
    }
    if (query.localId !== undefined) {
      // na cega aberta o local do retrato de uma unidade não pode filtrar (diria onde o sistema a
      // tinha): unidade filtra só pelo local da leitura (F3-REV-04)
      condicoes.push({
        OR: cega
          ? [{ unidadeId: null, localId: query.localId }, { localContadoId: query.localId }]
          : [{ localId: query.localId }, { localContadoId: query.localId }],
      })
    }
    if (busca !== '') {
      condicoes.push({
        OR: [
          { unidade: { codigo: { contains: busca.toUpperCase() } } },
          { variante: { modelo: { nomeChave: { contains: chaveTexto(busca) } } } },
          { variante: { corChave: { contains: chaveTexto(busca) } } },
        ],
      })
    }
    const where: Prisma.ContagemItemWhereInput = { contagemId: id, AND: condicoes }
    const linhas = await this.prisma.contagemItem.findMany({
      where,
      select: SELECAO_ITEM,
      orderBy: [{ id: 'asc' }],
    })
    const locais = await this.prisma.local.findMany({ select: SELECAO_LOCAL })
    const local = caminhos(locais)

    let classificados: Map<
      string,
      {
        situacao: SituacaoItem
        divergencia: number | null
        texto: string | null
        qtdSistemaFinal: number | null
      }
    > | null = null
    if (contagem.status === 'APROVADA') {
      // o que a aprovação gravou, texto incluído: nada é regerado depois (migration 0011)
      classificados = new Map(
        linhas.flatMap((l) =>
          l.situacao === null
            ? []
            : [
                [
                  l.id,
                  {
                    situacao: l.situacao,
                    divergencia: l.divergencia,
                    texto: l.texto,
                    qtdSistemaFinal: l.qtdSistemaFinal,
                  },
                ],
              ],
        ),
      )
    } else if (classificaAoVivo(contagem)) {
      classificados = (await classificarContagem(this.prisma, contagem, linhas)).porItem
    }
    const filtradas =
      query.situacao === undefined
        ? linhas
        : linhas.filter((l) => classificados?.get(l.id)?.situacao === query.situacao)
    const pagina = filtradas.slice(saltar(query), saltar(query) + query.pageSize)
    return montarPaginado(
      query,
      filtradas.length,
      pagina.map((l) => itemParaApi(l, local, cega, classificados?.get(l.id) ?? null)),
    )
  }

  /**
   * Relatório de divergências em CSV (todos os itens, agrupados pela situação). Na aprovada vale o
   * que a aprovação gravou, texto incluído (migration 0011); em revisão ou aberta e não cega, a
   * classificação de agora. Aberta e cega é 409: o relatório mostraria os números escondidos.
   */
  async relatorio(id: string): Promise<{ numero: number; csv: string }> {
    const contagem = await this.prisma.contagem.findUnique({
      where: { id },
      select: { numero: true, status: true, cega: true },
    })
    if (!contagem) throw naoEncontrado('Contagem não encontrada')
    if (ehCegaAberta(contagem)) {
      const mensagem = `A contagem ${contagem.numero} está aberta e cega: encerre para ver o relatório.`
      throw conflito(mensagem, [{ path: 'status', message: mensagem }])
    }
    const { data } = await this.listarItens(id, {
      page: 1,
      pageSize: MAX_UNIDADES_NO_RETRATO + MAX_BALDES_NO_RETRATO + 100_000,
      q: '',
      order: 'asc',
    })
    const ordem = (i: ItemContagem) =>
      i.situacao === undefined ? SITUACOES_ITEM.length : ORDEM_RELATORIO.indexOf(i.situacao)
    const itens = [...data].sort((a, b) => ordem(a) - ordem(b))
    const csv = gerarCsv(
      [
        { titulo: 'Situação', tipo: 'texto' },
        { titulo: 'Código', tipo: 'texto' },
        { titulo: 'Tipo de peça', tipo: 'texto' },
        { titulo: 'Modelo', tipo: 'texto' },
        { titulo: 'Tamanho', tipo: 'texto' },
        { titulo: 'Cor', tipo: 'texto' },
        { titulo: 'Condição', tipo: 'texto' },
        { titulo: 'Local no sistema', tipo: 'texto' },
        { titulo: 'Local contado', tipo: 'texto' },
        { titulo: 'Qtd no sistema', tipo: 'inteiro' },
        { titulo: 'Qtd contada', tipo: 'inteiro' },
        { titulo: 'Divergência', tipo: 'inteiro' },
        { titulo: 'Observação', tipo: 'texto' },
        { titulo: 'Contado por', tipo: 'texto' },
        { titulo: 'Contado em', tipo: 'data' },
      ],
      itens.map((i) => [
        i.situacao === undefined ? '' : ROTULO_SITUACAO_ITEM[i.situacao],
        i.unidade?.codigo ?? '',
        i.variante.tipoPeca.nome,
        i.variante.modelo.nome,
        i.variante.tamanho.rotulo,
        i.variante.cor,
        ROTULO_CONDICAO[i.condicao],
        i.local?.caminho ?? '',
        i.localContado?.caminho ?? '',
        i.qtdSistema,
        i.qtdContada,
        i.divergencia,
        i.texto,
        i.contadoPor?.nome ?? '',
        i.contadoEm,
      ]),
    )
    return { numero: contagem.numero, csv }
  }

  // ---- escrita ----

  async abrir(entrada: AbrirContagemInput, usuarioId: string): Promise<Contagem> {
    const id = await transacionarSerializavel(
      this.prisma,
      async (tx) => {
        let ramo: string[] | null = null
        if (entrada.localId !== null) {
          const locais = await locaisComAncestrais(tx, [entrada.localId])
          const porId = new Map(locais.map((l) => [l.id, l]))
          if (!porId.has(entrada.localId)) {
            throw validacao('Dados inválidos', [
              { path: 'localId', message: 'Local não encontrado' },
            ])
          }
          if (!ativoEfetivo(entrada.localId, porId)) {
            const mensagem = 'O local está inativo: escolha outro'
            throw conflito(mensagem, [{ path: 'localId', message: mensagem }])
          }
          ramo = await ramoDoLocal(tx, entrada.localId)
        }
        if (entrada.tipoPecaId !== null) {
          const tipo = await tx.tipoPeca.findUnique({
            where: { id: entrada.tipoPecaId },
            select: { ativo: true },
          })
          if (!tipo) {
            throw validacao('Dados inválidos', [
              { path: 'tipoPecaId', message: 'Tipo de peça não encontrado' },
            ])
          }
          if (!tipo.ativo) {
            const mensagem = 'O tipo de peça está inativo: escolha outro'
            throw conflito(mensagem, [{ path: 'tipoPecaId', message: mensagem }])
          }
        }

        await exigirEscopoLivre(tx, ramo, entrada.tipoPecaId)

        const escopo = { locais: ramo, tipoPecaId: entrada.tipoPecaId }
        const tamanho = await tamanhoDoRetrato(tx, escopo)
        if (tamanho.unidades > MAX_UNIDADES_NO_RETRATO || tamanho.baldes > MAX_BALDES_NO_RETRATO) {
          const mensagem = `Escopo grande demais (${tamanho.unidades} unidades e ${tamanho.baldes} baldes): divida a contagem por local`
          throw conflito(mensagem, [{ path: 'localId', message: mensagem }])
        }

        const seqAbertura = await seqAtual(tx)
        const retrato = await lerRetrato(tx, escopo)
        const criada = await tx.contagem.create({
          data: {
            localId: entrada.localId,
            tipoPecaId: entrada.tipoPecaId,
            cega: entrada.cega,
            obs: entrada.obs,
            seqAbertura,
            abertaPorId: usuarioId,
          },
          select: { id: true },
        })
        if (ramo !== null) {
          await tx.contagemLocal.createMany({
            data: ramo.map((localId) => ({ contagemId: criada.id, localId })),
          })
        }
        const itens = [
          ...retrato.unidades.map((u) => ({
            id: uuidV7(),
            contagemId: criada.id,
            origem: 'ESPERADO' as const,
            varianteId: u.varianteId,
            unidadeId: u.id,
            condicao: u.condicao,
            localId: u.localId,
            qtdSistema: 1,
          })),
          ...retrato.baldes.map((b) => ({
            id: uuidV7(),
            contagemId: criada.id,
            origem: 'ESPERADO' as const,
            varianteId: b.varianteId,
            unidadeId: null,
            condicao: b.condicao,
            localId: b.localId,
            localContadoId: b.localId,
            qtdSistema: b.qtd,
          })),
        ]
        for (let i = 0; i < itens.length; i += 1000) {
          await tx.contagemItem.createMany({ data: itens.slice(i, i + 1000) })
        }
        return criada.id
      },
      OPCOES_ABRIR,
    )
    return this.buscar(id)
  }

  async ler(id: string, entrada: LeiturasInput, usuarioId: string): Promise<ResultadoLeituras> {
    const { cega, lidas } = await transacionarSerializavel(
      this.prisma,
      async (tx) => {
        const contagem = await travarContagem(tx, id, 'compartilhada')
        if (contagem.status !== 'ABERTA') throw erroDeStatus(contagem, 'contar')
        await this.conferirLocalDaContagem(tx, contagem, entrada.localId, 'localId', 'leitura')

        const unidades = await tx.unidade.findMany({
          where: { codigo: { in: entrada.codigos } },
          select: {
            id: true,
            codigo: true,
            condicao: true,
            status: true,
            localId: true,
            varianteId: true,
            variante: {
              select: { modelo: { select: { tipoPeca: { select: { id: true, nome: true } } } } },
            },
          },
        })
        const porCodigo = new Map(unidades.map((u) => [u.codigo, u]))
        const invalidos: DetalheErro[] = []
        const conflitantes: DetalheErro[] = []
        entrada.codigos.forEach((codigo, i) => {
          const u = porCodigo.get(codigo)
          const recusa = recusaDaLeitura(
            u === undefined
              ? null
              : {
                  status: u.status,
                  tipoPecaId: u.variante.modelo.tipoPeca.id,
                  tipoNome: u.variante.modelo.tipoPeca.nome,
                },
            contagem.tipo_peca_id,
          )
          if (recusa === null) return
          const detalhe = { path: `codigos.${i}`, message: `${codigo}: ${recusa.mensagem}` }
          if (recusa.status === 400) invalidos.push(detalhe)
          else conflitantes.push(detalhe)
        })
        if (invalidos.length > 0) {
          throw validacao(mensagemDeFalhas([...invalidos, ...conflitantes]), [
            ...invalidos,
            ...conflitantes,
          ])
        }
        if (conflitantes.length > 0) throw conflito(mensagemDeFalhas(conflitantes), conflitantes)

        const lidasAgora = entrada.codigos.flatMap((codigo) => {
          const u = porCodigo.get(codigo)
          return u === undefined ? [] : [u]
        })
        // a trava vem antes da marca: um movimento em voo nessas unidades confirma primeiro
        await travarUnidadesParaLeitura(
          tx,
          lidasAgora.map((u) => u.id),
        )
        const seq = await seqAtual(tx)
        const agora = new Date()
        // a peça fora do retrato (ENCONTRADO) guarda em local_id onde o sistema a tinha na hora da
        // leitura (F3-INVENTARIO-02): é o "Local no sistema" das divergências. A esperada mantém o
        // local do retrato. Releitura de encontrada atualiza o local junto com a marca
        await tx.$executeRaw(
          Prisma.sql`INSERT INTO contagem_item (id, contagem_id, origem, variante_id, unidade_id,
              condicao, local_id, local_contado_id, qtd_sistema, qtd_contada, seq_contagem,
              contado_por_id, contado_em, zerado_no_encerramento)
            SELECT k.id, ${id}::uuid, 'ENCONTRADO'::origem_item_contagem, k.v, k.u, k.c::condicao,
              k.l, ${entrada.localId}::uuid, 0, 1, ${seq}, ${usuarioId}::uuid, ${agora}, false
            FROM unnest(${lidasAgora.map(() => uuidV7())}::uuid[], ${lidasAgora.map((u) => u.varianteId)}::uuid[],
              ${lidasAgora.map((u) => u.id)}::uuid[], ${lidasAgora.map((u) => u.condicao)}::text[],
              ${lidasAgora.map((u) => u.localId)}::uuid[]) AS k(id, v, u, c, l)
            ON CONFLICT (contagem_id, unidade_id) WHERE unidade_id IS NOT NULL DO UPDATE SET
              local_id = CASE WHEN contagem_item.origem = 'ENCONTRADO' THEN EXCLUDED.local_id
                ELSE contagem_item.local_id END,
              local_contado_id = EXCLUDED.local_contado_id, qtd_contada = 1,
              seq_contagem = EXCLUDED.seq_contagem, contado_por_id = EXCLUDED.contado_por_id,
              contado_em = EXCLUDED.contado_em, zerado_no_encerramento = false`,
        )
        return {
          cega: contagem.cega,
          lidas: lidasAgora.map((u) => ({ codigo: u.codigo, unidadeId: u.id })),
        }
      },
      OPCOES_ESCRITA,
    )
    if (cega) return { lidas }
    return { lidas: await this.comSituacao(id, lidas) }
  }

  async removerLeituras(id: string, entrada: RemoverLeiturasInput): Promise<Contagem> {
    await transacionarSerializavel(
      this.prisma,
      async (tx) => {
        const contagem = await travarContagem(tx, id, 'compartilhada')
        if (contagem.status !== 'ABERTA') throw erroDeStatus(contagem, 'contar')
        const itens = await tx.contagemItem.findMany({
          where: { contagemId: id, unidadeId: { in: entrada.unidadeIds } },
          select: { id: true, unidadeId: true, origem: true, qtdContada: true },
        })
        const porUnidade = new Map(itens.map((i) => [i.unidadeId, i]))
        const faltando: DetalheErro[] = []
        entrada.unidadeIds.forEach((unidadeId, i) => {
          const item = porUnidade.get(unidadeId)
          if (item === undefined || item.qtdContada === null) {
            faltando.push({ path: `unidadeIds.${i}`, message: 'Esta peça não foi lida' })
          }
        })
        if (faltando.length > 0) throw validacao(mensagemDeFalhas(faltando), faltando)
        // a peça encontrada não estava no retrato: desfazer a leitura apaga o item; a esperada
        // volta a "não lida"
        const encontrados = itens.filter((i) => i.origem === 'ENCONTRADO').map((i) => i.id)
        const esperados = itens.filter((i) => i.origem === 'ESPERADO').map((i) => i.id)
        if (encontrados.length > 0) {
          await tx.contagemItem.deleteMany({ where: { id: { in: encontrados } } })
        }
        if (esperados.length > 0) {
          await tx.contagemItem.updateMany({
            where: { id: { in: esperados } },
            data: {
              qtdContada: null,
              seqContagem: null,
              contadoPorId: null,
              contadoEm: null,
              localContadoId: null,
              zeradoNoEncerramento: false,
            },
          })
        }
      },
      OPCOES_ESCRITA,
    )
    return this.buscar(id)
  }

  async gravarQuantidades(
    id: string,
    entrada: QuantidadesInput,
    usuarioId: string,
  ): Promise<Contagem> {
    await transacionarSerializavel(
      this.prisma,
      async (tx) => {
        const contagem = await travarContagem(tx, id, 'compartilhada')
        if (contagem.status !== 'ABERTA') throw erroDeStatus(contagem, 'contar')

        const variantes = await tx.variante.findMany({
          where: { id: { in: [...new Set(entrada.itens.map((i) => i.varianteId))] } },
          select: {
            id: true,
            modelo: {
              select: { tipoPeca: { select: { id: true, nome: true, rastreio: true } } },
            },
          },
        })
        const porVariante = new Map(variantes.map((v) => [v.id, v.modelo.tipoPeca]))
        const escopo = await locaisDoEscopo(tx, contagem)
        const locais = await locaisComAncestrais(
          tx,
          entrada.itens.map((i) => i.localId),
        )
        const porLocal = new Map(locais.map((l) => [l.id, l]))
        const invalidos: DetalheErro[] = []
        const conflitantes: DetalheErro[] = []
        entrada.itens.forEach((item, i) => {
          const tipo = porVariante.get(item.varianteId)
          if (tipo === undefined) {
            invalidos.push({ path: `itens.${i}.varianteId`, message: 'Variante não encontrada' })
          } else if (tipo.rastreio !== 'QUANTIDADE') {
            invalidos.push({
              path: `itens.${i}.varianteId`,
              message: 'Peça com etiqueta: conte pela leitura do código',
            })
          } else if (contagem.tipo_peca_id !== null && tipo.id !== contagem.tipo_peca_id) {
            conflitantes.push({
              path: `itens.${i}.varianteId`,
              message: `Fora do escopo desta contagem: ${tipo.nome}`,
            })
          }
          if (!porLocal.has(item.localId)) {
            invalidos.push({ path: `itens.${i}.localId`, message: 'Local não encontrado' })
          } else if (escopo !== null && !escopo.has(item.localId)) {
            conflitantes.push({
              path: `itens.${i}.localId`,
              message: 'Local fora do escopo desta contagem',
            })
          } else if (!ativoEfetivo(item.localId, porLocal)) {
            conflitantes.push({ path: `itens.${i}.localId`, message: 'O local está inativo' })
          }
        })
        if (invalidos.length > 0) {
          throw validacao(mensagemDeFalhas([...invalidos, ...conflitantes]), [
            ...invalidos,
            ...conflitantes,
          ])
        }
        if (conflitantes.length > 0) throw conflito(mensagemDeFalhas(conflitantes), conflitantes)

        // a trava vem antes da marca: uma saída em voo do balde confirma primeiro (§2.3). Balde
        // sem linha em `saldo` não trava: fica com a marca da abertura, e qualquer movimento nele
        // depois dela o deixa como alterado (F3-REV-01, D-091)
        const travados = await travarBaldesParaLeitura(tx, entrada.itens)
        const seq = await seqAtual(tx)
        const agora = new Date()
        const itens = entrada.itens
        const marcas = itens.map((i) =>
          travados.has(chaveDoBaldeContado(i)) ? seq : contagem.seq_abertura,
        )
        await tx.$executeRaw(
          Prisma.sql`INSERT INTO contagem_item (id, contagem_id, origem, variante_id, unidade_id,
              condicao, local_id, local_contado_id, qtd_sistema, qtd_contada, seq_contagem,
              contado_por_id, contado_em, zerado_no_encerramento)
            SELECT k.id, ${id}::uuid, 'ENCONTRADO'::origem_item_contagem, k.v, NULL, k.c::condicao,
              k.l, k.l, 0, k.q, k.s, ${usuarioId}::uuid, ${agora}, false
            FROM unnest(${itens.map(() => uuidV7())}::uuid[], ${itens.map((i) => i.varianteId)}::uuid[],
              ${itens.map((i) => i.condicao)}::text[], ${itens.map((i) => i.localId)}::uuid[],
              ${itens.map((i) => i.qtdContada)}::int[], ${marcas}::int[]) AS k(id, v, c, l, q, s)
            ON CONFLICT (contagem_id, variante_id, condicao, local_id) WHERE unidade_id IS NULL
            DO UPDATE SET qtd_contada = EXCLUDED.qtd_contada, seq_contagem = EXCLUDED.seq_contagem,
              contado_por_id = EXCLUDED.contado_por_id, contado_em = EXCLUDED.contado_em,
              zerado_no_encerramento = false`,
        )
      },
      OPCOES_ESCRITA,
    )
    return this.buscar(id)
  }

  async encerrar(id: string, entrada: EncerrarContagemInput, usuarioId: string): Promise<Contagem> {
    await transacionarSerializavel(
      this.prisma,
      async (tx) => {
        const contagem = await travarContagem(tx, id, 'exclusiva')
        if (contagem.status !== 'ABERTA') throw erroDeStatus(contagem, 'encerrar')
        const semContagem = await tx.contagemItem.count({
          where: { contagemId: id, unidadeId: null, qtdContada: null },
        })
        if (semContagem > 0 && !entrada.naoContadosComoZero) {
          const mensagem = `Faltam ${semContagem} ${semContagem === 1 ? 'balde' : 'baldes'} sem contagem: conte ou encerre com os não contados como zero`
          throw conflito(mensagem, [{ path: 'naoContadosComoZero', message: mensagem }])
        }
        // unidade não lida é falta; balde sem número (com o aceite) vale zero. A marca é a da
        // abertura, e o reabrir desfaz só estes zeros
        await tx.contagemItem.updateMany({
          where: { contagemId: id, qtdContada: null },
          data: {
            qtdContada: 0,
            seqContagem: contagem.seq_abertura,
            contadoPorId: usuarioId,
            contadoEm: new Date(),
            zeradoNoEncerramento: true,
          },
        })
        await tx.contagem.update({
          where: { id },
          data: { status: 'EM_REVISAO', encerradaEm: new Date() },
        })
      },
      OPCOES_ESCRITA,
    )
    return this.buscar(id)
  }

  async reabrir(id: string): Promise<Contagem> {
    await transacionarSerializavel(
      this.prisma,
      async (tx) => {
        const contagem = await travarContagem(tx, id, 'exclusiva')
        if (contagem.status !== 'EM_REVISAO') throw erroDeStatus(contagem, 'reabrir')
        await tx.contagemItem.updateMany({
          where: { contagemId: id, zeradoNoEncerramento: true },
          data: {
            qtdContada: null,
            seqContagem: null,
            contadoPorId: null,
            contadoEm: null,
            zeradoNoEncerramento: false,
          },
        })
        await tx.contagem.update({ where: { id }, data: { status: 'ABERTA', encerradaEm: null } })
      },
      OPCOES_ESCRITA,
    )
    return this.buscar(id)
  }

  async cancelar(id: string, entrada: CancelarContagemInput, usuarioId: string): Promise<Contagem> {
    await transacionarSerializavel(
      this.prisma,
      async (tx) => {
        const contagem = await travarContagem(tx, id, 'exclusiva')
        if (contagem.status !== 'ABERTA' && contagem.status !== 'EM_REVISAO') {
          throw erroDeStatus(contagem, 'cancelar')
        }
        await tx.contagem.update({
          where: { id },
          data: {
            status: 'CANCELADA',
            canceladaPorId: usuarioId,
            canceladaEm: new Date(),
            motivoCancelamento: entrada.motivo,
          },
        })
      },
      OPCOES_ESCRITA,
    )
    return this.buscar(id)
  }

  // ---- apoio ----

  private resumoBase(l: LinhaContagem, local: ReturnType<typeof caminhos>) {
    return {
      id: l.id,
      numero: l.numero,
      status: l.status,
      escopo: { local: local(l.localId), tipoPeca: l.tipoPeca },
      cega: l.cega,
      abertaEm: l.abertaEm.toISOString(),
      abertaPor: l.abertaPor,
    }
  }

  /** Local da leitura: existe, está no escopo (ou qualquer um, na contagem só por tipo) e ativo. */
  private async conferirLocalDaContagem(
    tx: Db,
    contagem: LinhaTrava,
    localId: string,
    path: string,
    oQue: string,
  ): Promise<void> {
    const locais = await locaisComAncestrais(tx, [localId])
    const porId = new Map(locais.map((l) => [l.id, l]))
    if (!porId.has(localId)) {
      throw validacao('Dados inválidos', [{ path, message: 'Local não encontrado' }])
    }
    const escopo = await locaisDoEscopo(tx, contagem)
    if (escopo !== null && !escopo.has(localId)) {
      const mensagem = `O local da ${oQue} está fora do escopo desta contagem`
      throw conflito(mensagem, [{ path, message: mensagem }])
    }
    if (!ativoEfetivo(localId, porId)) {
      const mensagem = `O local da ${oQue} está inativo`
      throw conflito(mensagem, [{ path, message: mensagem }])
    }
  }

  /** A situação de cada leitura (contagem não cega), classificada contra o estado atual. */
  private async comSituacao(
    id: string,
    lidas: { codigo: string; unidadeId: string }[],
  ): Promise<ResultadoLeituras['lidas']> {
    const contagem = await this.prisma.contagem.findUniqueOrThrow({
      where: { id },
      select: { id: true, localId: true, seqAbertura: true },
    })
    const itens: LinhaItem[] = await this.prisma.contagemItem.findMany({
      where: { contagemId: id, unidadeId: { in: lidas.map((l) => l.unidadeId) } },
      select: SELECAO_ITEM,
    })
    const { porItem } = await classificarContagem(this.prisma, contagem, itens)
    const porUnidade = new Map(itens.map((i) => [i.unidadeId, porItem.get(i.id)?.situacao]))
    return lidas.map((l) => {
      const situacao = porUnidade.get(l.unidadeId)
      return situacao === undefined ? l : { ...l, situacao }
    })
  }
}

function mensagemDeFalhas(detalhes: readonly DetalheErro[]): string {
  return detalhes.length === 1
    ? (detalhes[0]?.message ?? 'Operação inválida')
    : `${detalhes.length} problemas impedem a operação. Nada foi gravado.`
}

/**
 * Sobreposição (D-094): não se abre contagem cujo escopo cruza o de outra aberta ou em revisão.
 * Cruza quando os ramos têm local em comum (sem local é o almoxarifado inteiro) e os tipos são
 * compatíveis (tipo nulo cruza com qualquer um).
 */
async function exigirEscopoLivre(
  tx: Db,
  ramo: readonly string[] | null,
  tipoPecaId: string | null,
): Promise<void> {
  const [outra] = await tx.$queryRaw<{ numero: number; status: StatusContagem }[]>(
    Prisma.sql`SELECT c.numero, c.status::text AS status FROM contagem c
      WHERE c.status IN ('ABERTA', 'EM_REVISAO')
        AND (c.tipo_peca_id IS NULL OR ${tipoPecaId}::uuid IS NULL OR c.tipo_peca_id = ${tipoPecaId}::uuid)
        AND (c.local_id IS NULL OR ${ramo === null}
          OR EXISTS (SELECT 1 FROM contagem_local cl
            WHERE cl.contagem_id = c.id AND cl.local_id = ANY(${ramo ?? []}::uuid[])))
      ORDER BY c.numero LIMIT 1`,
  )
  if (outra) {
    const mensagem = `O escopo cruza com o da contagem ${outra.numero}, ${ROTULO_STATUS_CONTAGEM[outra.status].toLowerCase()}: encerre ou cancele aquela antes`
    throw conflito(mensagem, [{ path: 'localId', message: mensagem }])
  }
}
