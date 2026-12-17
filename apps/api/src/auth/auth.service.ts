import { HttpStatus, Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { JwtService } from '@nestjs/jwt'
import type { AlterarSenhaInput, LoginInput, UsuarioSessao } from '@becas/shared'
import type { Env } from '../config/env'
import { ErroApi, naoAutenticado } from '../comum/erro-api'
import { PrismaService } from '../prisma/prisma.service'
import {
  JWT_AUDIENCE_EQUIPE,
  JWT_ISSUER,
  MENSAGEM_CREDENCIAIS_INVALIDAS,
  ttlParaSegundos,
} from './auth.constantes'
import { SenhaService } from './senha.service'
import { RefreshEmitido, SessaoService } from './sessao.service'

export interface SessaoEmitida {
  accessToken: string
  usuario: UsuarioSessao
  refresh: RefreshEmitido
}

const SELECAO_SESSAO = { id: true, nome: true, email: true, papel: true, ativo: true } as const

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService<Env, true>,
    private readonly senhas: SenhaService,
    private readonly sessoes: SessaoService,
  ) {}

  async login(entrada: LoginInput): Promise<SessaoEmitida> {
    const usuario = await this.prisma.usuario.findUnique({ where: { email: entrada.email } })
    if (!usuario) {
      await this.senhas.conferirFicticio(entrada.senha)
      throw this.credenciaisInvalidas()
    }
    const confere = await this.senhas.conferir(entrada.senha, usuario.senhaHash)
    if (!confere || !usuario.ativo) throw this.credenciaisInvalidas()

    await this.prisma.usuario.update({
      where: { id: usuario.id },
      data: { ultimoLoginEm: new Date() },
    })
    return this.emitir(usuario, await this.sessoes.criar(usuario.id))
  }

  async renovar(tokenBruto: string | undefined): Promise<SessaoEmitida> {
    if (!tokenBruto) throw naoAutenticado()
    const rotacionado = await this.sessoes.rotacionar(tokenBruto)
    const usuario = await this.prisma.usuario.findUnique({
      where: { id: rotacionado.usuarioId },
      select: SELECAO_SESSAO,
    })
    if (!usuario?.ativo) {
      await this.sessoes.revogarDoUsuario(rotacionado.usuarioId)
      throw naoAutenticado()
    }
    return this.emitir(usuario, rotacionado)
  }

  async sair(tokenBruto: string | undefined): Promise<void> {
    if (tokenBruto) await this.sessoes.revogarPorToken(tokenBruto)
  }

  async alterarSenha(usuarioId: string, entrada: AlterarSenhaInput): Promise<SessaoEmitida> {
    const usuario = await this.prisma.usuario.findUnique({ where: { id: usuarioId } })
    if (!usuario?.ativo) throw naoAutenticado()
    // 400 e não 401: um 401 faria o cliente tentar renovar a sessão em vez de mostrar o erro
    if (!(await this.senhas.conferir(entrada.senhaAtual, usuario.senhaHash))) {
      throw new ErroApi(HttpStatus.BAD_REQUEST, 'VALIDACAO', 'Dados inválidos', [
        { path: 'senhaAtual', message: 'Senha atual incorreta' },
      ])
    }
    await this.prisma.usuario.update({
      where: { id: usuarioId },
      data: { senhaHash: await this.senhas.gerarHash(entrada.novaSenha) },
    })
    await this.sessoes.revogarDoUsuario(usuarioId)
    return this.emitir(usuario, await this.sessoes.criar(usuarioId))
  }

  private async emitir(
    usuario: Pick<UsuarioSessao, 'id' | 'nome' | 'email' | 'papel'>,
    refresh: RefreshEmitido,
  ): Promise<SessaoEmitida> {
    const accessToken = await this.jwt.signAsync(
      {},
      {
        subject: usuario.id,
        audience: JWT_AUDIENCE_EQUIPE,
        issuer: JWT_ISSUER,
        expiresIn: ttlParaSegundos(this.config.get('JWT_EQUIPE_ACCESS_TTL', { infer: true })),
      },
    )
    return {
      accessToken,
      usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email, papel: usuario.papel },
      refresh,
    }
  }

  private credenciaisInvalidas(): ErroApi {
    return new ErroApi(
      HttpStatus.UNAUTHORIZED,
      'CREDENCIAIS_INVALIDAS',
      MENSAGEM_CREDENCIAIS_INVALIDAS,
    )
  }
}
