import { HttpStatus, Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import type { Env } from '../config/env'
import { ErroApi, naoAutenticado } from '../comum/erro-api'
import { PrismaService } from '../prisma/prisma.service'
import { JANELA_REFRESH_REPETIDO_MS } from './auth.constantes'

export interface RefreshEmitido {
  token: string
  expiraEm: Date
}

export interface RefreshRotacionado extends RefreshEmitido {
  usuarioId: string
}

const hashDoToken = (token: string): string => createHash('sha256').update(token).digest('hex')

@Injectable()
export class SessaoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** Abre uma sessão nova, em família nova, e devolve o refresh opaco (só o hash fica no banco). */
  criar(usuarioId: string, familiaId: string = randomUUID()): Promise<RefreshEmitido> {
    return this.gravar(this.prisma, usuarioId, familiaId)
  }

  /**
   * Troca o refresh por outro da mesma família. Token já rotacionado: dentro da janela é
   * corrida entre abas (401 REFRESH_REPETIDO, sem revogar); fora dela indica roubo e a
   * família inteira é revogada.
   */
  async rotacionar(tokenBruto: string): Promise<RefreshRotacionado> {
    const sessao = await this.prisma.sessaoEquipe.findUnique({
      where: { tokenHash: hashDoToken(tokenBruto) },
    })
    const agora = new Date()
    if (!sessao || sessao.revogadaEm || sessao.expiraEm <= agora) throw naoAutenticado()

    if (sessao.rotacionadaEm) {
      if (agora.getTime() - sessao.rotacionadaEm.getTime() <= JANELA_REFRESH_REPETIDO_MS) {
        throw this.refreshRepetido()
      }
      await this.revogarFamilia(sessao.familiaId)
      throw naoAutenticado()
    }

    return this.prisma.$transaction(async (tx) => {
      // condicional: de duas requisições simultâneas com o mesmo token, só uma rotaciona
      const rotacionadas = await tx.sessaoEquipe.updateMany({
        where: { id: sessao.id, rotacionadaEm: null, revogadaEm: null },
        data: { rotacionadaEm: agora },
      })
      if (rotacionadas.count === 0) throw this.refreshRepetido()
      const novo = await this.gravar(tx, sessao.usuarioId, sessao.familiaId)
      return { ...novo, usuarioId: sessao.usuarioId }
    })
  }

  /** Revoga a família do refresh apresentado. Token desconhecido não é erro (logout idempotente). */
  async revogarPorToken(tokenBruto: string): Promise<void> {
    const sessao = await this.prisma.sessaoEquipe.findUnique({
      where: { tokenHash: hashDoToken(tokenBruto) },
      select: { familiaId: true },
    })
    if (sessao) await this.revogarFamilia(sessao.familiaId)
  }

  async revogarDoUsuario(usuarioId: string): Promise<void> {
    await this.prisma.sessaoEquipe.updateMany({
      where: { usuarioId, revogadaEm: null },
      data: { revogadaEm: new Date() },
    })
  }

  private async revogarFamilia(familiaId: string): Promise<void> {
    await this.prisma.sessaoEquipe.updateMany({
      where: { familiaId, revogadaEm: null },
      data: { revogadaEm: new Date() },
    })
  }

  private refreshRepetido(): ErroApi {
    return new ErroApi(
      HttpStatus.UNAUTHORIZED,
      'REFRESH_REPETIDO',
      'Esta sessão já foi renovada por outra requisição. Tente de novo.',
    )
  }

  private async gravar(
    cliente: Pick<PrismaService, 'sessaoEquipe'>,
    usuarioId: string,
    familiaId: string,
  ): Promise<RefreshEmitido> {
    const token = randomBytes(32).toString('base64url')
    const dias = this.config.get('REFRESH_TTL_DIAS', { infer: true })
    const expiraEm = new Date(Date.now() + dias * 86_400_000)
    await cliente.sessaoEquipe.create({
      data: { usuarioId, familiaId, tokenHash: hashDoToken(token), expiraEm },
    })
    return { token, expiraEm }
  }
}
