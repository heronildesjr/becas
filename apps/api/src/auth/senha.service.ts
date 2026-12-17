import { Injectable, OnModuleInit } from '@nestjs/common'
import { randomBytes } from 'node:crypto'
import { conferirHashSenha, gerarHashSenha } from './senha'

@Injectable()
export class SenhaService implements OnModuleInit {
  private hashFicticio = ''

  async onModuleInit(): Promise<void> {
    this.hashFicticio = await gerarHashSenha(randomBytes(16).toString('hex'))
  }

  gerarHash(senha: string): Promise<string> {
    return gerarHashSenha(senha)
  }

  conferir(senha: string, hashSalvo: string): Promise<boolean> {
    return conferirHashSenha(senha, hashSalvo)
  }

  /** Gasta o mesmo tempo de uma verificação real quando o e-mail não existe. */
  async conferirFicticio(senha: string): Promise<void> {
    await this.conferir(senha, this.hashFicticio)
  }
}
