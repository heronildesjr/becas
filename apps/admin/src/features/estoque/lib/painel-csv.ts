import {
  CONDICOES,
  FAIXAS_FILA,
  ROTULO_CONDICAO,
  ROTULO_FAIXA_FILA,
  ROTULO_MOTIVO_BAIXA,
  ROTULO_ORIGEM_PERDA,
  ROTULO_RECORTE,
  ROTULO_STATUS,
  faixaDaFila,
  gerarCsv,
  type BlocoAcuracidade,
  type BlocoCondicao,
  type BlocoEnvelhecimento,
  type BlocoFila,
  type BlocoParadas,
  type BlocoPerdas,
  type BlocoTamanhos,
  type BlocoValor,
  type CelulaCsv,
  type ColunaExportacaoCsv,
  type Recorte,
  type ResultadoRecorte,
} from '@becas/shared'
import { linhasDosItens } from './apresentacao-montaveis'

/**
 * Colunas de cada bloco do painel para o `gerarCsv` (D-100). O CSV sai no navegador, com os
 * dados já carregados na tela: sem nova rota.
 */

/** Montáveis do kit escolhido: uma linha por item, com o kit, a cor e o recorte repetidos. */
export function csvMontaveis(
  kit: string,
  cor: string | null,
  recorte: Recorte,
  resultado: ResultadoRecorte,
): string {
  const contexto = [kit, cor, ROTULO_RECORTE[recorte]] as const
  const linhasItens = linhasDosItens(resultado).map((l) => [
    ...contexto,
    l.rotulo,
    l.obrigatorio ? 'Obrigatório' : 'Opcional',
    l.qtdPorKit,
    l.aptas,
    l.kits,
    l.sobra,
    l.gargalo ? 'Sim' : 'Não',
  ])
  return gerarCsv(
    [
      { titulo: 'Kit', tipo: 'texto' },
      { titulo: 'Cor', tipo: 'texto' },
      { titulo: 'Recorte', tipo: 'texto' },
      { titulo: 'Item', tipo: 'texto' },
      { titulo: 'Tipo', tipo: 'texto' },
      { titulo: 'Por kit', tipo: 'inteiro' },
      { titulo: 'Aptas', tipo: 'inteiro' },
      { titulo: 'Kits', tipo: 'inteiro' },
      { titulo: 'Sobra parada', tipo: 'inteiro' },
      { titulo: 'Gargalo', tipo: 'texto' },
    ],
    linhasItens,
  )
}

const COLUNAS_CONDICAO: ColunaExportacaoCsv[] = CONDICOES.map((c) => ({
  titulo: ROTULO_CONDICAO[c],
  tipo: 'inteiro',
}))

export function csvCondicao(bloco: BlocoCondicao): string {
  const linhas: CelulaCsv[][] = bloco.linhas.map((l) => [
    l.tipoPeca.nome,
    ...CONDICOES.map((c) => l.porCondicao[c] ?? 0),
    l.total,
  ])
  const total = CONDICOES.reduce((soma, c) => soma + (bloco.totais[c] ?? 0), 0)
  linhas.push(['Total', ...CONDICOES.map((c) => bloco.totais[c] ?? 0), total])
  return gerarCsv(
    [
      { titulo: 'Tipo de peça', tipo: 'texto' },
      ...COLUNAS_CONDICAO,
      { titulo: 'Total', tipo: 'inteiro' },
    ],
    linhas,
  )
}

export function csvEnvelhecimento(bloco: BlocoEnvelhecimento): string {
  return gerarCsv(
    [
      { titulo: 'Lote', tipo: 'inteiro' },
      { titulo: 'Data do lote', tipo: 'data' },
      { titulo: 'Modelo', tipo: 'texto' },
      { titulo: 'Idade (meses)', tipo: 'inteiro' },
      { titulo: 'Unidades', tipo: 'inteiro' },
      ...COLUNAS_CONDICAO,
      // Uma casa decimal com vírgula: o formato do percentual serve ao número de usos.
      { titulo: 'Usos médios', tipo: 'percentual' },
    ],
    bloco.linhas.map((l) => [
      l.lote.numero,
      l.lote.data,
      l.modelo.nome,
      l.idadeMeses,
      l.unidades,
      ...CONDICOES.map((c) => l.porCondicao[c] ?? 0),
      l.usosMedios,
    ]),
  )
}

export function csvTamanhos(bloco: BlocoTamanhos): string {
  return gerarCsv(
    [
      { titulo: 'Tipo de peça', tipo: 'texto' },
      { titulo: 'Tamanho', tipo: 'texto' },
      { titulo: 'Aptas', tipo: 'inteiro' },
      { titulo: 'Parcela do tipo (%)', tipo: 'percentual' },
    ],
    bloco.tipos.flatMap((t) =>
      t.tamanhos.map((tam) => [t.tipoPeca.nome, tam.tamanho.rotulo, tam.aptas, tam.parcela]),
    ),
  )
}

export function csvValor(bloco: BlocoValor): string {
  // linha toda sem custo fica com o valor vazio: zero e desconhecido não são a mesma coisa
  const linhas: CelulaCsv[][] = bloco.linhas.map((l) => [
    l.tipoPeca.nome,
    ROTULO_CONDICAO[l.condicao],
    l.pecas,
    l.pecasSemCusto,
    l.pecasSemCusto >= l.pecas ? null : l.centavos,
  ])
  linhas.push(['Total', null, null, bloco.pecasSemCusto, bloco.totalCentavos])
  return gerarCsv(
    [
      { titulo: 'Tipo de peça', tipo: 'texto' },
      { titulo: 'Condição', tipo: 'texto' },
      { titulo: 'Peças', tipo: 'inteiro' },
      { titulo: 'Sem custo (fora da soma)', tipo: 'inteiro' },
      { titulo: 'Valor (R$)', tipo: 'centavos' },
    ],
    linhas,
  )
}

export function csvParadas(bloco: BlocoParadas): string {
  return gerarCsv(
    [
      { titulo: 'Controle', tipo: 'texto' },
      { titulo: 'Código', tipo: 'texto' },
      { titulo: 'Peça', tipo: 'texto' },
      { titulo: 'Local', tipo: 'texto' },
      { titulo: 'Quantidade', tipo: 'inteiro' },
      { titulo: 'Último movimento ou saída', tipo: 'data' },
    ],
    [
      ...bloco.unidades.map((u) => [
        'Unidade',
        u.codigo,
        u.rotulo,
        u.local?.caminho ?? null,
        1,
        u.ultimoMovimentoEm,
      ]),
      ...bloco.saldos.map((s) => [
        'Por quantidade',
        null,
        s.variante.rotulo,
        null,
        s.qtd,
        s.ultimaSaidaEm,
      ]),
    ],
  )
}

export function csvFila(bloco: BlocoFila): string {
  const linhas: CelulaCsv[][] = bloco.unidades.map((u) => [
    u.codigo,
    u.rotulo,
    ROTULO_STATUS[u.status],
    1,
    u.dias,
    ROTULO_FAIXA_FILA[faixaDaFila(u.dias)],
  ])
  const { higienizacao, manutencao } = bloco.pecasPorQuantidade
  if (higienizacao > 0)
    linhas.push([
      null,
      'Peças por quantidade',
      ROTULO_STATUS.HIGIENIZACAO,
      higienizacao,
      null,
      null,
    ])
  if (manutencao > 0)
    linhas.push([null, 'Peças por quantidade', ROTULO_STATUS.MANUTENCAO, manutencao, null, null])
  return gerarCsv(
    [
      { titulo: 'Código', tipo: 'texto' },
      { titulo: 'Peça', tipo: 'texto' },
      { titulo: 'Status', tipo: 'texto' },
      { titulo: 'Quantidade', tipo: 'inteiro' },
      { titulo: 'Dias no status', tipo: 'inteiro' },
      { titulo: 'Faixa', tipo: 'texto' },
    ],
    linhas,
  )
}

/** Faixas da fila na ordem do contrato, com zero nas que não vieram. */
export function faixasDaFila(bloco: BlocoFila): BlocoFila['faixas'] {
  return FAIXAS_FILA.map(
    (faixa) =>
      bloco.faixas.find((f) => f.faixa === faixa) ?? { faixa, higienizacao: 0, manutencao: 0 },
  )
}

export function csvAcuracidade(bloco: BlocoAcuracidade): string {
  return gerarCsv(
    [
      { titulo: 'Contagem', tipo: 'inteiro' },
      { titulo: 'Aprovada em', tipo: 'data' },
      { titulo: 'Quebra', tipo: 'texto' },
      { titulo: 'Nome', tipo: 'texto' },
      { titulo: 'Itens', tipo: 'inteiro' },
      { titulo: 'Divergentes', tipo: 'inteiro' },
      { titulo: 'Acuracidade (%)', tipo: 'percentual' },
    ],
    bloco.contagens.flatMap((c) => {
      const base = [c.contagem.numero, c.contagem.aprovadaEm] as const
      return [
        [...base, 'Geral', null, c.itens, c.divergentes, c.acuracidade],
        ...c.porLocal.map((l) => [
          ...base,
          'Local',
          l.local.caminho,
          l.itens,
          l.divergentes,
          l.acuracidade,
        ]),
        ...c.porTipo.map((t) => [
          ...base,
          'Tipo de peça',
          t.tipoPeca.nome,
          t.itens,
          t.divergentes,
          t.acuracidade,
        ]),
      ]
    }),
  )
}

/** Origem em texto, com o motivo da baixa quando há. */
export function rotuloDaPerda(linha: BlocoPerdas['linhas'][number]): string {
  const origem = ROTULO_ORIGEM_PERDA[linha.origem]
  return linha.motivoBaixa ? `${origem}: ${ROTULO_MOTIVO_BAIXA[linha.motivoBaixa]}` : origem
}

/** O custo veio (A e M)? Para o atendente o campo some do servidor e a coluna também. */
export function perdasTemCusto(bloco: BlocoPerdas): boolean {
  return bloco.linhas.some((l) => l.custo !== undefined)
}

export function csvPerdas(bloco: BlocoPerdas): string {
  const comCusto = perdasTemCusto(bloco)
  const colunas: ColunaExportacaoCsv[] = [
    { titulo: 'Modelo', tipo: 'texto' },
    { titulo: 'Origem', tipo: 'texto' },
    { titulo: 'Quantidade', tipo: 'inteiro' },
  ]
  if (comCusto) colunas.push({ titulo: 'Custo (R$)', tipo: 'centavos' })
  return gerarCsv(
    colunas,
    bloco.linhas.map((l) => {
      const linha: CelulaCsv[] = [l.modelo.nome, rotuloDaPerda(l), l.qtd]
      if (comCusto) linha.push(l.custo ?? null)
      return linha
    }),
  )
}
