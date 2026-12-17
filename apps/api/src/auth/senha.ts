import { hash, verify } from '@node-rs/argon2'

// argon2id (padrão da lib) com os parâmetros mínimos recomendados pela OWASP.
const OPCOES = { memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const

export function gerarHashSenha(senha: string): Promise<string> {
  return hash(senha, OPCOES)
}

export async function conferirHashSenha(senha: string, hashSalvo: string): Promise<boolean> {
  try {
    return await verify(hashSalvo, senha)
  } catch {
    return false
  }
}
