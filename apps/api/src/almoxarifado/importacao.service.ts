import { Injectable } from '@nestjs/common'
import { createHash } from 'node:crypto'
import { parse } from 'csv-parse/sync'
import {
  MAX_ITENS_LOTE,
  MAX_LINHAS_COM_ERRO_NA_PREVIA,
  MAX_LINHAS_CSV,
  MAX_LINHAS_VALIDAS_NA_PREVIA,
  MAX_UNIDADES_POR_ITEM,
  MAX_UNIDADES_POR_LOTE,
  centavosDeTexto,
  chaveTexto,
  codigoLegadoSchema,
  criarLoteSchema,
  detectarSeparador,
  interpretarCabecalho,
  interpretarCondicao,
  interpretarQuantidade,
  normalizarCsv,
  normalizarCodigo,
  normalizarEspacos,
  rotuloCaminho,
  separarCaminhoLocal,
  type Condicao,
  type CriarLoteInput,
  type DetalheErro,
  type ImportarLoteQuery,
  type LinhaPrevia,
  type Lote,
  type PreviaImportacao,
  type Rastreio,
} from '@becas/shared'
import { ErroApi, conflito, validacao } from '../comum/erro-api'
import { PrismaService } from '../prisma/prisma.service'
import { traduzirDetalhesDoLote } from './importacao-erros'
import { LotesService } from './lotes.service'
import { SELECAO_LOCAL, ativoEfetivo, rotulosDosLocais, type LinhaLocal } from './mapeadores'

type Celulas = string[]
interface RegistroCsv {
  /** Número da linha no arquivo (o cabeçalho é a linha 1). */
  linha: number
  celulas: Celulas
}

interface VarianteConhecida {
  id: string
  rotulo: string
  rastreio: Rastreio
}

interface LinhaAnalisada {
  previa: LinhaPrevia
  /** Preenchido só quando a linha é válida. */
  dados: {
    variante: VarianteConhecida
    condicao: Condicao
    qtd: number
    codigo: string | null
    localId: string
    custoUnit: number | null
  } | null
}

export interface Analise {
  hash: string
  previa: PreviaImportacao
  /** O lote montado a partir do arquivo; `null` se algo impede a importação. */
  lote: CriarLoteInput | null
  /** As linhas do arquivo que formaram cada item do lote (mesma ordem de `lote.itens`). */
  linhasPorItem: number[][]
}

function ehRegistroComInfo(valor: unknown): valor is { info: { lines: number }; record: string[] } {
  if (typeof valor !== 'object' || valor === null) return false
  const { info, record } = valor as { info?: unknown; record?: unknown }
  return (
    Array.isArray(record) &&
    typeof info === 'object' &&
    info !== null &&
    typeof (info as { lines?: unknown }).lines === 'number'
  )
}

const DATA_BR = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Fortaleza' })

/** Procura o local pelo caminho de nomes a partir da raiz, pela chave do texto. */
function acharLocalPorCaminho(
  partes: readonly string[],
  locais: readonly LinhaLocal[],
): LinhaLocal | undefined {
  let pai: string | null = null
  let achado: LinhaLocal | undefined
  for (const parte of partes) {
    const chave = chaveTexto(parte)
    achado = locais.find((l) => l.paiId === pai && l.nomeChave === chave)
    if (achado === undefined) return undefined
    pai = achado.id
  }
  return achado
}

@Injectable()
export class ImportacaoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lotes: LotesService,
  ) {}

  /** Lê o arquivo, valida linha a linha e monta o lote. Não grava nada. */
  async analisar(textoBruto: string, query: ImportarLoteQuery): Promise<Analise> {
    const texto = normalizarCsv(textoBruto)
    if (texto.trim() === '') {
      throw validacao('Dados inválidos', [{ path: 'arquivo', message: 'O arquivo está vazio.' }])
    }
    const hash = createHash('sha256').update(texto).digest('hex')
    const jaImportado = await this.buscarImportacao(hash)
    const problemasGerais: string[] = []

    const registros = this.lerRegistros(texto, problemasGerais)
    const [cabecalhoBruto, ...dados] = registros
    if (cabecalhoBruto === undefined) {
      throw validacao('Dados inválidos', [
        { path: 'arquivo', message: problemasGerais[0] ?? 'O arquivo não tem cabeçalho.' },
      ])
    }
    if (dados.length > MAX_LINHAS_CSV) {
      const mensagem = `O arquivo tem ${dados.length} linhas de dados; o limite é ${MAX_LINHAS_CSV}. Divida em mais de um arquivo.`
      throw validacao('Dados inválidos', [{ path: 'arquivo', message: mensagem }])
    }

    const cabecalho = interpretarCabecalho(cabecalhoBruto.celulas)
    for (const nome of cabecalho.desconhecidas) {
      problemasGerais.push(`Coluna não reconhecida: ${nome}`)
    }
    for (const coluna of cabecalho.repetidas) problemasGerais.push(`Coluna repetida: ${coluna}`)
    for (const coluna of cabecalho.faltando) problemasGerais.push(`Falta a coluna: ${coluna}`)

    const [variantes, locais, fornecedor] = await Promise.all([
      this.variantesAtivas(),
      this.prisma.local.findMany({ select: SELECAO_LOCAL }),
      query.fornecedorId === undefined
        ? null
        : this.prisma.fornecedor.findUnique({
            where: { id: query.fornecedorId },
            select: { ativo: true },
          }),
    ])
    if (query.tipo === 'COMPRA' && query.fornecedorId !== undefined) {
      if (fornecedor === null) problemasGerais.push('Fornecedor não encontrado.')
      else if (!fornecedor.ativo) problemasGerais.push('O fornecedor está inativo. Escolha outro.')
    }
    if (query.tipo === 'LEGADO' && query.fornecedorId !== undefined) {
      problemasGerais.push('Entrada de acervo não tem fornecedor.')
    }
    const porId = new Map(locais.map((l) => [l.id, l]))
    const rotulos = rotulosDosLocais(locais)
    let padraoId: string | null = null
    if (query.localPadraoId !== undefined) {
      if (!porId.has(query.localPadraoId)) problemasGerais.push('O local padrão não existe.')
      else if (!ativoEfetivo(query.localPadraoId, porId)) {
        problemasGerais.push('O local padrão está inativo. Escolha outro.')
      } else padraoId = query.localPadraoId
    }

    const linhas: LinhaAnalisada[] = []
    if (problemasGerais.length === 0) {
      const codigosNoBanco = await this.codigosJaUsados(dados, cabecalho.colunas.codigo)
      const codigosVistos = new Map<string, number>()
      for (const registro of dados) {
        linhas.push(
          this.analisarLinha(registro, {
            colunas: cabecalho.colunas,
            tipoDoLote: query.tipo,
            variantes,
            locais,
            porId,
            rotulos,
            padraoId,
            codigosNoBanco,
            codigosVistos,
          }),
        )
      }
    }

    const grupos = this.agrupar(linhas)
    const itens = grupos.map((g) => g.item)
    const comErro = linhas.filter((l) => l.dados === null)
    const lote = this.montarLote(query, itens, problemasGerais, comErro.length)

    const unidades = itens
      .filter((i) => i.rastreioEsperado === 'UNITARIO')
      .reduce((soma, i) => soma + i.qtd, 0)
    const pecasEmSaldo = itens
      .filter((i) => i.rastreioEsperado === 'QUANTIDADE')
      .reduce((soma, i) => soma + i.qtd, 0)
    const comCusto = itens.filter((i) => i.custoUnit !== null)
    const previa: PreviaImportacao = {
      hash,
      totalLinhas: dados.length,
      validas: linhas.length - comErro.length,
      invalidas: comErro.length,
      resumo: {
        itens: itens.length,
        unidades,
        pecasEmSaldo,
        custoTotal:
          comCusto.length === 0
            ? null
            : comCusto.reduce((soma, i) => soma + i.qtd * (i.custoUnit ?? 0), 0),
      },
      jaImportado,
      problemasGerais,
      linhas: [
        ...comErro.slice(0, MAX_LINHAS_COM_ERRO_NA_PREVIA).map((l) => l.previa),
        ...linhas
          .filter((l) => l.dados !== null)
          .slice(0, MAX_LINHAS_VALIDAS_NA_PREVIA)
          .map((l) => l.previa),
      ].sort((a, b) => a.numero - b.numero),
    }
    return { hash, previa, lote, linhasPorItem: grupos.map((g) => g.linhas) }
  }

  /** A prévia: o que o arquivo faria, sem gravar. */
  async previa(texto: string, query: ImportarLoteQuery): Promise<PreviaImportacao> {
    return (await this.analisar(texto, query)).previa
  }

  /** Revalida tudo e grava tudo ou nada. Linha inválida: 400 com o número da linha e a coluna. */
  async importar(texto: string, query: ImportarLoteQuery, usuarioId: string): Promise<Lote> {
    const { hash, previa, lote, linhasPorItem } = await this.analisar(texto, query)
    if (previa.jaImportado !== null) {
      throw conflito(mensagemJaImportado(previa.jaImportado.numero, previa.jaImportado.em), [
        {
          path: 'arquivo',
          message: mensagemJaImportado(previa.jaImportado.numero, previa.jaImportado.em),
        },
      ])
    }
    if (previa.problemasGerais.length > 0 || previa.invalidas > 0 || lote === null) {
      const detalhes: DetalheErro[] = [
        ...previa.problemasGerais.map((message) => ({ path: 'arquivo', message })),
        ...previa.linhas
          .filter((l) => l.situacao === 'erro')
          .flatMap((l) =>
            l.erros.map((e) => ({ path: `linhas.${l.numero}.${e.coluna}`, message: e.mensagem })),
          ),
      ].slice(0, MAX_LINHAS_COM_ERRO_NA_PREVIA)
      throw validacao('O arquivo tem problemas. Nada foi importado.', detalhes)
    }
    try {
      return await this.lotes.criar(lote, usuarioId, { hash, arquivo: query.arquivoNome ?? null })
    } catch (erro) {
      // o lote fala em itens.N; quem importou precisa da linha e da coluna do arquivo
      if (erro instanceof ErroApi && erro.detalhes !== undefined) {
        throw new ErroApi(
          erro.getStatus(),
          erro.codigo,
          erro.message,
          traduzirDetalhesDoLote(erro.detalhes, linhasPorItem),
        )
      }
      throw erro
    }
  }

  // ---- leitura do arquivo ----

  private lerRegistros(texto: string, problemas: string[]): RegistroCsv[] {
    const primeiraLinha = texto.split('\n', 1)[0] ?? ''
    try {
      // com `info`, cada item traz o registro e a linha do arquivo (o tipo da biblioteca não mostra isso)
      const lidos: unknown = parse(texto, {
        delimiter: detectarSeparador(primeiraLinha),
        bom: true,
        skip_empty_lines: true,
        relax_column_count: false,
        info: true,
      })
      if (!Array.isArray(lidos)) return []
      return lidos.flatMap((r: unknown): RegistroCsv[] =>
        ehRegistroComInfo(r) ? [{ linha: r.info.lines, celulas: r.record }] : [],
      )
    } catch (erro) {
      const detalhe = erro instanceof Error ? erro.message : 'arquivo ilegível'
      const linha = (erro as { lines?: number }).lines
      problemas.push(
        `Não foi possível ler o arquivo${linha === undefined ? '' : ` (linha ${linha})`}: ${detalhe}`,
      )
      return []
    }
  }

  private async buscarImportacao(hash: string): Promise<PreviaImportacao['jaImportado']> {
    const lote = await this.prisma.loteEntrada.findUnique({
      where: { importacaoHash: hash },
      select: { id: true, numero: true, criadoEm: true },
    })
    return lote === null
      ? null
      : { loteId: lote.id, numero: lote.numero, em: lote.criadoEm.toISOString() }
  }

  private async variantesAtivas(): Promise<Map<string, VarianteConhecida>> {
    const variantes = await this.prisma.variante.findMany({
      where: { ativo: true, modelo: { ativo: true, tipoPeca: { ativo: true } } },
      select: {
        id: true,
        cor: true,
        corChave: true,
        tamanho: { select: { rotulo: true, rotuloChave: true } },
        modelo: {
          select: {
            nome: true,
            nomeChave: true,
            tipoPeca: { select: { nomeChave: true, rastreio: true } },
          },
        },
      },
    })
    return new Map(
      variantes.map((v) => [
        chaveDaVariante(
          v.modelo.tipoPeca.nomeChave,
          v.modelo.nomeChave,
          v.tamanho.rotuloChave,
          v.corChave,
        ),
        {
          id: v.id,
          rotulo: `${v.modelo.nome} ${v.tamanho.rotulo} ${v.cor}`,
          rastreio: v.modelo.tipoPeca.rastreio,
        },
      ]),
    )
  }

  /** Códigos do arquivo que já existem em alguma unidade (para avisar antes de gravar). */
  private async codigosJaUsados(
    registros: readonly RegistroCsv[],
    indice: number | undefined,
  ): Promise<Set<string>> {
    if (indice === undefined) return new Set()
    const codigos = registros
      .map((r) => normalizarCodigo(normalizarEspacos(r.celulas[indice] ?? '')))
      .filter((c) => c !== '')
    if (codigos.length === 0) return new Set()
    const existentes = await this.prisma.unidade.findMany({
      where: { codigo: { in: codigos } },
      select: { codigo: true },
    })
    return new Set(existentes.map((u) => u.codigo))
  }

  // ---- uma linha ----

  private analisarLinha(
    registro: RegistroCsv,
    ctx: {
      colunas: Partial<Record<string, number>>
      tipoDoLote: 'COMPRA' | 'LEGADO'
      variantes: ReadonlyMap<string, VarianteConhecida>
      locais: readonly LinhaLocal[]
      porId: ReadonlyMap<string, LinhaLocal>
      rotulos: ReadonlyMap<string, string>
      padraoId: string | null
      codigosNoBanco: ReadonlySet<string>
      codigosVistos: Map<string, number>
    },
  ): LinhaAnalisada {
    const erros: { coluna: string; mensagem: string }[] = []
    const erro = (coluna: string, mensagem: string): void => {
      erros.push({ coluna, mensagem })
    }
    const celula = (coluna: string): string => {
      const indice = ctx.colunas[coluna]
      return indice === undefined ? '' : normalizarEspacos(registro.celulas[indice] ?? '')
    }

    // variante: tipo, modelo, tamanho e cor, todos obrigatórios
    const [tipo, modelo, tamanho, cor] = [
      celula('tipo'),
      celula('modelo'),
      celula('tamanho'),
      celula('cor'),
    ]
    for (const [coluna, valor] of [
      ['tipo', tipo],
      ['modelo', modelo],
      ['tamanho', tamanho],
      ['cor', cor],
    ] as const) {
      if (valor === '') erro(coluna, 'Informe este campo.')
    }
    let variante: VarianteConhecida | undefined
    if (tipo !== '' && modelo !== '' && tamanho !== '' && cor !== '') {
      variante = ctx.variantes.get(
        chaveDaVariante(chaveTexto(tipo), chaveTexto(modelo), chaveTexto(tamanho), chaveTexto(cor)),
      )
      if (variante === undefined) {
        erro(
          'modelo',
          `Variante não encontrada: ${modelo}, ${tamanho}, ${cor}. Cadastre no catálogo antes de importar.`,
        )
      }
    }

    // condição: obrigatória no acervo; na compra, vazia vale Nova
    let condicao: Condicao | undefined
    const textoCondicao = celula('condicao')
    if (textoCondicao === '') {
      if (ctx.tipoDoLote === 'COMPRA') condicao = 'NOVA'
      else erro('condicao', 'Informe a condição da peça no acervo.')
    } else {
      condicao = interpretarCondicao(textoCondicao)
      if (condicao === undefined) {
        erro('condicao', `Condição não reconhecida: ${textoCondicao}.`)
      }
    }

    const quantidade = interpretarQuantidade(celula('quantidade'))
    if (quantidade === undefined) {
      erro('quantidade', 'Quantidade inválida: use um número inteiro de 1 a 5000.')
    }

    // código: só no acervo, só em peça com etiqueta, uma peça por linha
    const textoCodigo = celula('codigo').toUpperCase()
    let codigo: string | null = null
    if (textoCodigo !== '') {
      if (ctx.tipoDoLote === 'COMPRA') {
        erro('codigo', 'A etiqueta de uma compra é sempre gerada pelo sistema.')
      } else if (variante !== undefined && variante.rastreio !== 'UNITARIO') {
        erro('codigo', 'Peças por quantidade não têm código próprio.')
      } else {
        const lido = codigoLegadoSchema.safeParse(textoCodigo)
        if (!lido.success) {
          erro('codigo', lido.error.issues[0]?.message ?? 'Código inválido.')
        } else {
          codigo = lido.data
          if (quantidade !== undefined && quantidade !== 1) {
            erro('quantidade', 'Com código informado a quantidade tem de ser 1.')
          }
          const anterior = ctx.codigosVistos.get(codigo)
          if (anterior !== undefined) {
            erro('codigo', `Código repetido no arquivo (já aparece na linha ${anterior}).`)
          } else ctx.codigosVistos.set(codigo, registro.linha)
          if (ctx.codigosNoBanco.has(codigo)) {
            erro('codigo', 'Já existe uma unidade com este código.')
          }
        }
      }
    }

    // local: caminho a partir da raiz, ou o padrão da requisição
    let localId: string | null = null
    const textoLocal = celula('local')
    if (textoLocal === '') {
      if (ctx.padraoId === null) erro('local', 'Informe o local ou escolha um local padrão.')
      else localId = ctx.padraoId
    } else {
      const achado = acharLocalPorCaminho(separarCaminhoLocal(textoLocal), ctx.locais)
      if (achado === undefined) erro('local', `Local não encontrado: ${textoLocal}.`)
      else if (!ativoEfetivo(achado.id, ctx.porId)) {
        erro('local', `O local ${rotuloCaminho(separarCaminhoLocal(textoLocal))} está inativo.`)
      } else localId = achado.id
    }

    // custo em reais
    let custoUnit: number | null = null
    const textoCusto = celula('custo')
    if (textoCusto !== '') {
      const valor = centavosDeTexto(textoCusto)
      if (valor === undefined)
        erro('custo', `Valor inválido: ${textoCusto}. Use, por exemplo, 85,00.`)
      else custoUnit = valor
    }

    const previa: LinhaPrevia = {
      numero: registro.linha,
      situacao: erros.length === 0 ? 'ok' : 'erro',
      erros,
      rotulo: variante?.rotulo ?? null,
      condicao: condicao ?? null,
      quantidade: quantidade ?? null,
      codigo,
      local: localId === null ? null : (ctx.rotulos.get(localId) ?? null),
      custo: custoUnit,
    }
    if (
      erros.length > 0 ||
      variante === undefined ||
      condicao === undefined ||
      quantidade === undefined ||
      localId === null
    ) {
      return { previa, dados: null }
    }
    return { previa, dados: { variante, condicao, qtd: quantidade, codigo, localId, custoUnit } }
  }

  // ---- agrupamento e lote ----

  /**
   * Linhas sem código com a mesma (variante, condição, local, custo) viram um item de quantidades
   * somadas; linhas com código da mesma chave viram um item com a lista de códigos.
   */
  private agrupar(linhas: readonly LinhaAnalisada[]): { item: ItemAgrupado; linhas: number[] }[] {
    const grupos = new Map<string, { item: ItemAgrupado; linhas: LinhaAnalisada[] }>()
    for (const linha of linhas) {
      const d = linha.dados
      if (d === null) continue
      const chave = [
        d.codigo === null ? 's' : 'c',
        d.variante.id,
        d.condicao,
        d.localId,
        d.custoUnit ?? '',
      ].join('|')
      const grupo = grupos.get(chave)
      if (grupo === undefined) {
        grupos.set(chave, {
          item: {
            varianteId: d.variante.id,
            rastreioEsperado: d.variante.rastreio,
            condicao: d.condicao,
            localId: d.localId,
            qtd: d.qtd,
            custoUnit: d.custoUnit,
            codigos: d.codigo === null ? null : [d.codigo],
          },
          linhas: [linha],
        })
      } else {
        grupo.item.qtd += d.qtd
        if (d.codigo !== null) grupo.item.codigos = [...(grupo.item.codigos ?? []), d.codigo]
        grupo.linhas.push(linha)
      }
    }
    const itens: { item: ItemAgrupado; linhas: number[] }[] = []
    for (const { item, linhas: doGrupo } of grupos.values()) {
      // peça com etiqueta passa do limite por item: acusa em todas as linhas do grupo
      if (item.rastreioEsperado === 'UNITARIO' && item.qtd > MAX_UNIDADES_POR_ITEM) {
        for (const linha of doGrupo) {
          linha.previa.situacao = 'erro'
          linha.previa.erros.push({
            coluna: 'quantidade',
            mensagem: `As linhas desta peça somam ${item.qtd} unidades; o limite por item é ${MAX_UNIDADES_POR_ITEM}.`,
          })
          linha.dados = null
        }
      } else itens.push({ item, linhas: doGrupo.map((l) => l.previa.numero) })
    }
    return itens
  }

  private montarLote(
    query: ImportarLoteQuery,
    itens: readonly ItemAgrupado[],
    problemas: string[],
    comErro: number,
  ): CriarLoteInput | null {
    if (itens.length > MAX_ITENS_LOTE) {
      problemas.push(
        `O arquivo gera ${itens.length} itens; o limite é ${MAX_ITENS_LOTE}. Divida em dois arquivos.`,
      )
    }
    const unidades = itens
      .filter((i) => i.rastreioEsperado === 'UNITARIO')
      .reduce((soma, i) => soma + i.qtd, 0)
    if (unidades > MAX_UNIDADES_POR_LOTE) {
      problemas.push(
        `O arquivo cria ${unidades} unidades; o limite por lote é ${MAX_UNIDADES_POR_LOTE}. Divida em mais de um arquivo.`,
      )
    }
    if (problemas.length > 0 || comErro > 0) return null
    if (itens.length === 0) {
      problemas.push('O arquivo não tem nenhuma linha de dados.')
      return null
    }
    const lote = criarLoteSchema.safeParse({
      tipo: query.tipo,
      data: query.data,
      fornecedorId: query.tipo === 'COMPRA' ? (query.fornecedorId ?? null) : null,
      obs: query.obs ?? null,
      itens: itens.map((i) => ({ ...i, corrigeBaixaId: null })),
    })
    if (!lote.success) {
      for (const problema of lote.error.issues) {
        problemas.push(`Dados do lote inválidos (${problema.path.join('.')}): ${problema.message}`)
      }
      return null
    }
    return lote.data
  }
}

interface ItemAgrupado {
  varianteId: string
  rastreioEsperado: Rastreio
  condicao: Condicao
  localId: string
  qtd: number
  custoUnit: number | null
  codigos: string[] | null
}

const chaveDaVariante = (tipo: string, modelo: string, tamanho: string, cor: string): string =>
  [tipo, modelo, tamanho, cor].join('|')

export function mensagemJaImportado(numero: number, emIso: string): string {
  return `Este arquivo já foi importado no lote ${numero}, em ${DATA_BR.format(new Date(emIso))}.`
}
