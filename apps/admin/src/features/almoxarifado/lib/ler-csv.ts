import { MAX_BYTES_CSV, type DetalheErro, type ImportarLoteQuery } from '@becas/shared'
import { ErroApi } from '@/lib/http-error'

export interface CsvLido {
  texto: string
  codificacao: 'utf-8' | 'windows-1252'
}

/** Decodifica o arquivo: tenta UTF-8 estrito e, havendo byte inválido, cai para windows-1252. Tira o BOM. */
export function decodificarCsv(bytes: Uint8Array): CsvLido {
  let texto: string
  let codificacao: CsvLido['codificacao'] = 'utf-8'
  try {
    texto = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    texto = new TextDecoder('windows-1252').decode(bytes)
    codificacao = 'windows-1252'
  }
  return { texto: texto.replace(/^\uFEFF/, ''), codificacao }
}

/** Recusa antes de enviar o que o servidor também recusaria. Devolve a mensagem ou null. */
export function validarArquivoCsv(arquivo: { name: string; size: number }): string | null {
  if (arquivo.size === 0) return 'O arquivo está vazio.'
  if (arquivo.size > MAX_BYTES_CSV) return 'O arquivo passa de 1 MB. Divida em dois arquivos.'
  return null
}

export interface ErroDeLinha {
  numero: number
  coluna: string
  mensagem: string
}

/** Erros `linhas.<n>.<coluna>` do servidor, ordenados por linha. O resto fica em `gerais`. */
export function separarErrosDeLinhas(details: readonly DetalheErro[]): {
  porLinha: ErroDeLinha[]
  gerais: string[]
} {
  const porLinha: ErroDeLinha[] = []
  const gerais: string[] = []
  for (const d of details) {
    const casou = /^linhas\.(\d+)\.(.+)$/.exec(d.path)
    if (casou === null) {
      gerais.push(d.message)
      continue
    }
    porLinha.push({ numero: Number(casou[1]), coluna: casou[2] ?? '', mensagem: d.message })
  }
  porLinha.sort((a, b) => a.numero - b.numero)
  return { porLinha, gerais }
}

export interface FalhaDeImportacao {
  mensagem: string
  porLinha: ErroDeLinha[]
  /** Arquivo já importado: não adianta tentar de novo. */
  jaImportado: boolean
}

/** Traduz a falha da prévia ou da confirmação em texto para a tela. */
export function interpretarFalhaDeImportacao(erro: unknown): FalhaDeImportacao {
  if (!(erro instanceof ErroApi)) {
    return {
      mensagem: 'Não foi possível enviar o arquivo. Tente de novo.',
      porLinha: [],
      jaImportado: false,
    }
  }
  if (erro.status === 0) {
    return { mensagem: 'Sem conexão com o servidor.', porLinha: [], jaImportado: false }
  }
  if (erro.status === 413) {
    return {
      mensagem: 'O arquivo é grande demais. Divida em arquivos de até 1 MB.',
      porLinha: [],
      jaImportado: false,
    }
  }
  if (erro.status === 415) {
    return {
      mensagem: 'Formato não aceito. Envie uma planilha salva como CSV.',
      porLinha: [],
      jaImportado: false,
    }
  }
  if (erro.status === 409) {
    const arquivo = erro.details.find((d) => d.path === 'arquivo')
    return { mensagem: arquivo?.message ?? erro.message, porLinha: [], jaImportado: true }
  }
  const { porLinha, gerais } = separarErrosDeLinhas(erro.details)
  const mensagem =
    gerais.length > 0
      ? gerais.join(' ')
      : porLinha.length > 0
        ? 'O arquivo tem linhas com erro. Corrija e envie de novo.'
        : erro.message
  return { mensagem, porLinha, jaImportado: false }
}

/** Chave dos parâmetros: se mudar depois da prévia, a prévia envelheceu e precisa ser refeita. */
export function chaveDaPrevia(
  query: ImportarLoteQuery,
  arquivo: { nome: string; tamanho: number; ultimaAlteracao: number },
): string {
  return JSON.stringify([
    query.tipo,
    query.data,
    query.fornecedorId ?? '',
    query.localPadraoId ?? '',
    query.obs ?? '',
    arquivo.nome,
    arquivo.tamanho,
    arquivo.ultimaAlteracao,
  ])
}
