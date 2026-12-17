export const COOKIE_REFRESH = 'becas_rt'
export const CAMINHO_COOKIE_REFRESH = '/api/auth'

export const JWT_ISSUER = 'becas'
export const JWT_AUDIENCE_EQUIPE = 'equipe'
export const JWT_ALGORITMO = 'HS256'

/** Reapresentar um refresh já rotacionado dentro desta janela é corrida entre abas, não roubo. */
export const JANELA_REFRESH_REPETIDO_MS = 10_000

export const MENSAGEM_CREDENCIAIS_INVALIDAS = 'E-mail ou senha inválidos'

const UNIDADE_SEGUNDOS = { s: 1, m: 60, h: 3600, d: 86_400 } as const

/** Converte "15m", "1h" etc. em segundos. O formato é validado no schema de env. */
export function ttlParaSegundos(ttl: string): number {
  const partes = /^(\d+)([smhd])$/.exec(ttl)
  const valor = partes?.[1]
  const unidade = partes?.[2] as keyof typeof UNIDADE_SEGUNDOS | undefined
  if (!valor || !unidade) throw new Error(`TTL inválido: ${ttl}`)
  return Number(valor) * UNIDADE_SEGUNDOS[unidade]
}
