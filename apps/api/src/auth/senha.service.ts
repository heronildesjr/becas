import { Injectable, OnModuleInit } from '@nestjs/common'
import { hash, verify } from '@node-rs/argon2'
import { randomBytes } from 'node:crypto'

// argon2id (padrão da lib) com os parâmetros mínimos recomendados pela OWASP
const OPCOES = { memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const

@Injectable()
export class SenhaService implements OnModuleInit {
  private hashFicticio = ''

  async onModuleInit(): Promise<void> {
    this.hashFicticio = await this.gerarHash(randomBytes(16).toString('hex'))
  }

  gerarHash(senha: string): Promise<string> {
    return hash(senha, OPCOES)
  }

  async conferir(senha: string, hashSalvo: string): Promise<boolean> {
    try {
      return await verify(hashSalvo, senha)
    } catch {
      return false
    }
  }

  /** Gasta o mesmo tempo de uma verificação real quando o e-mail não existe. */
  async conferirFicticio(senha: string): Promise<void> {
    await this.conferir(senha, this.hashFicticio)
  }
}
