import { erroApiSchema, respostaSessaoSchema } from '@becas/shared'
import type { z } from 'zod'
import { useSessaoStore } from '@/features/auth/sessao-store'
import { ErroApi } from './http-error'
import { queryClient } from './query-client'

const BASE = '/api'
const ROTAS_SEM_RENOVACAO = new Set(['/auth/login', '/auth/refresh', '/auth/logout'])
const ESPERA_REFRESH_REPETIDO_MS = 250
const TRAVA_RENOVACAO = 'becas.auth.refresh'

type Resultado = 'ok' | 'sem-sessao'

function esperar(ms: number): Promise<void> {
  return new Promise((resolver) => setTimeout(resolver, ms))
}

async function lerCorpo(resposta: Response): Promise<unknown> {
  const texto = await resposta.text()
  if (texto === '') return undefined
  try {
    return JSON.parse(texto) as unknown
  } catch {
    return undefined
  }
}

async function paraErro(resposta: Response): Promise<ErroApi> {
  const corpo = erroApiSchema.safeParse(await lerCorpo(resposta))
  if (corpo.success) {
    const { message, code, details } = corpo.data
    return new ErroApi(resposta.status, message, code, details)
  }
  return new ErroApi(resposta.status, 'Não foi possível concluir a operação. Tente de novo.')
}

async function buscar(caminho: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(`${BASE}${caminho}`, { credentials: 'same-origin', ...init })
  } catch {
    throw new ErroApi(0, 'Sem conexão com o servidor.')
  }
}

async function tentarRenovar(): Promise<'ok' | 'repetido' | 'sem-sessao'> {
  const resposta = await buscar('/auth/refresh', { method: 'POST' })
  if (resposta.ok) {
    const sessao = respostaSessaoSchema.parse(await lerCorpo(resposta))
    useSessaoStore.getState().entrar(sessao)
    return 'ok'
  }
  const erro = await paraErro(resposta)
  if (erro.code === 'REFRESH_REPETIDO') return 'repetido'
  if (resposta.status === 401) return 'sem-sessao'
  throw erro
}

async function executarRenovacao(): Promise<Resultado> {
  let resultado = await tentarRenovar()
  if (resultado === 'repetido') {
    await esperar(ESPERA_REFRESH_REPETIDO_MS)
    resultado = await tentarRenovar()
  }
  return resultado === 'ok' ? 'ok' : 'sem-sessao'
}

async function comTrava(tarefa: () => Promise<Resultado>): Promise<Resultado> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks
  return locks ? await locks.request(TRAVA_RENOVACAO, tarefa) : tarefa()
}

let renovacaoEmCurso: Promise<Resultado> | null = null

/**
 * Renova a sessão pelo cookie. Chamadas simultâneas compartilham uma única
 * renovação (e, entre abas, a trava de Web Locks), para o refresh rotativo
 * não ser apresentado duas vezes.
 */
export function renovarSessao(): Promise<Resultado> {
  renovacaoEmCurso ??= comTrava(executarRenovacao).finally(() => {
    renovacaoEmCurso = null
  })
  return renovacaoEmCurso
}

/** Zera a sessão local e o cache de consultas. */
export function encerrarSessaoLocal(): void {
  useSessaoStore.getState().encerrar()
  queryClient.clear()
}

/** Corpo que não é JSON (imagem, CSV): vai como veio, com o próprio `Content-Type`. */
interface CorpoBruto {
  conteudo: Blob | string
  tipoMime: string
}

interface Opcoes {
  corpo?: unknown
  bruto?: CorpoBruto
  query?: Record<string, string | number | boolean | undefined>
}

function montarCaminho(caminho: string, query: Opcoes['query']): string {
  if (!query) return caminho
  const params = new URLSearchParams()
  for (const [chave, valor] of Object.entries(query)) {
    if (valor !== undefined && valor !== '') params.set(chave, String(valor))
  }
  const texto = params.toString()
  return texto ? `${caminho}?${texto}` : caminho
}

async function enviar(metodo: string, caminho: string, opcoes: Opcoes): Promise<Response> {
  const alvo = montarCaminho(caminho, opcoes.query)
  const executar = (): Promise<Response> => {
    const headers: Record<string, string> = {}
    const token = useSessaoStore.getState().accessToken
    if (token) headers.Authorization = `Bearer ${token}`
    let body: BodyInit | undefined
    if (opcoes.bruto) {
      headers['Content-Type'] = opcoes.bruto.tipoMime
      body = opcoes.bruto.conteudo
    } else if (opcoes.corpo !== undefined) {
      headers['Content-Type'] = 'application/json'
      body = JSON.stringify(opcoes.corpo)
    }
    return buscar(alvo, { method: metodo, headers, body })
  }

  let resposta = await executar()
  if (resposta.status === 401 && !ROTAS_SEM_RENOVACAO.has(caminho)) {
    const resultado = await renovarSessao()
    if (resultado === 'sem-sessao') {
      encerrarSessaoLocal()
      throw await paraErro(resposta)
    }
    resposta = await executar()
  }
  if (!resposta.ok) throw await paraErro(resposta)
  return resposta
}

async function comSchema<T>(
  metodo: string,
  caminho: string,
  schema: z.ZodType<T>,
  opcoes: Opcoes,
): Promise<T> {
  const resposta = await enviar(metodo, caminho, opcoes)
  return schema.parse(await lerCorpo(resposta))
}

/**
 * Nome do arquivo no `Content-Disposition` (`attachment; filename="x.csv"`), com ou sem aspas e
 * também na forma `filename*=UTF-8''x.csv`. Sem cabeçalho ou sem nome, `null`.
 */
export function nomeDoContentDisposition(cabecalho: string | null): string | null {
  if (!cabecalho) return null
  const estendido = /filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i.exec(cabecalho)?.[1]
  if (estendido) {
    try {
      return decodeURIComponent(estendido.trim().replace(/^"|"$/g, ''))
    } catch {
      // nome mal codificado: tenta a forma simples
    }
  }
  const simples = /filename\s*=\s*("([^"]*)"|[^;]+)/i.exec(cabecalho)
  const nome = (simples?.[2] ?? simples?.[1] ?? '').trim()
  return nome === '' ? null : nome
}

export interface ArquivoBaixado {
  blob: Blob
  /** O nome que o servidor sugeriu, quando sugeriu. */
  nomeArquivo: string | null
}

/**
 * Baixa um arquivo da API (CSV de exportação) com o mesmo token e a mesma renovação do resto. Erro
 * do servidor (o 409 do teto de linhas, por exemplo) vira `ErroApi` com a mensagem dele.
 */
export async function baixarArquivo(
  caminho: string,
  query?: Opcoes['query'],
): Promise<ArquivoBaixado> {
  const resposta = await enviar('GET', caminho, { query })
  return {
    blob: await resposta.blob(),
    nomeArquivo: nomeDoContentDisposition(resposta.headers.get('Content-Disposition')),
  }
}

export const http = {
  get: <T>(caminho: string, schema: z.ZodType<T>, query?: Opcoes['query']) =>
    comSchema('GET', caminho, schema, { query }),
  post: <T>(caminho: string, schema: z.ZodType<T>, corpo?: unknown) =>
    comSchema('POST', caminho, schema, { corpo }),
  patch: <T>(caminho: string, schema: z.ZodType<T>, corpo?: unknown) =>
    comSchema('PATCH', caminho, schema, { corpo }),
  /** Envia o corpo bruto (a foto reduzida) e lê a resposta com o schema. */
  postBinario: <T>(caminho: string, schema: z.ZodType<T>, blob: Blob, tipoMime: string) =>
    comSchema('POST', caminho, schema, { bruto: { conteudo: blob, tipoMime } }),
  /** Envia texto puro (o CSV) com query opcional. */
  postTexto: <T>(
    caminho: string,
    schema: z.ZodType<T>,
    texto: string,
    tipoMime: string,
    query?: Opcoes['query'],
  ) => comSchema('POST', caminho, schema, { bruto: { conteudo: texto, tipoMime }, query }),
  async postVazio(caminho: string, corpo?: unknown): Promise<void> {
    await enviar('POST', caminho, { corpo })
  },
}
