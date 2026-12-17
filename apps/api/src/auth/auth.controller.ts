import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, Res } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Throttle } from '@nestjs/throttler'
import {
  alterarSenhaSchema,
  loginSchema,
  type AlterarSenhaInput,
  type LoginInput,
  type RespostaSessao,
  type UsuarioSessao,
} from '@becas/shared'
import type { CookieOptions, Request, Response } from 'express'
import type { Env } from '../config/env'
import { ErroApi } from '../comum/erro-api'
import { ZodPipe } from '../comum/zod.pipe'
import { CAMINHO_COOKIE_REFRESH, COOKIE_REFRESH } from './auth.constantes'
import { AuthService, SessaoEmitida } from './auth.service'
import { Publico } from './decorators/publico.decorator'
import { UsuarioAtual } from './decorators/usuario-atual.decorator'

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  @Publico()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('login')
  async login(
    @Req() requisicao: Request,
    @Body(new ZodPipe(loginSchema)) entrada: LoginInput,
    @Res({ passthrough: true }) resposta: Response,
  ): Promise<RespostaSessao> {
    this.conferirOrigem(requisicao)
    return this.responder(resposta, await this.auth.login(entrada))
  }

  @Publico()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  async refresh(
    @Req() requisicao: Request,
    @Res({ passthrough: true }) resposta: Response,
  ): Promise<RespostaSessao> {
    this.conferirOrigem(requisicao)
    try {
      return this.responder(resposta, await this.auth.renovar(this.lerCookie(requisicao)))
    } catch (erro) {
      // sessão inválida: não deixa o cookie morto no navegador (exceto na corrida entre abas)
      if (!(erro instanceof ErroApi) || erro.codigo !== 'REFRESH_REPETIDO')
        this.limparCookie(resposta)
      throw erro
    }
  }

  @Publico()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('logout')
  async logout(
    @Req() requisicao: Request,
    @Res({ passthrough: true }) resposta: Response,
  ): Promise<void> {
    this.conferirOrigem(requisicao)
    await this.auth.sair(this.lerCookie(requisicao))
    this.limparCookie(resposta)
  }

  @Get('me')
  me(@UsuarioAtual() usuario: UsuarioSessao): UsuarioSessao {
    return usuario
  }

  @HttpCode(HttpStatus.OK)
  @Post('senha')
  async alterarSenha(
    @UsuarioAtual() usuario: UsuarioSessao,
    @Body(new ZodPipe(alterarSenhaSchema)) entrada: AlterarSenhaInput,
    @Res({ passthrough: true }) resposta: Response,
  ): Promise<RespostaSessao> {
    return this.responder(resposta, await this.auth.alterarSenha(usuario.id, entrada))
  }

  private responder(resposta: Response, sessao: SessaoEmitida): RespostaSessao {
    const dias = this.config.get('REFRESH_TTL_DIAS', { infer: true })
    resposta.cookie(COOKIE_REFRESH, sessao.refresh.token, {
      ...this.opcoesCookie(),
      maxAge: dias * 86_400_000,
    })
    return { accessToken: sessao.accessToken, usuario: sessao.usuario }
  }

  private limparCookie(resposta: Response): void {
    resposta.clearCookie(COOKIE_REFRESH, this.opcoesCookie())
  }

  private opcoesCookie(): CookieOptions {
    return {
      httpOnly: true,
      sameSite: 'strict',
      path: CAMINHO_COOKIE_REFRESH,
      secure: this.config.get('COOKIE_SECURE', { infer: true }),
    }
  }

  private lerCookie(requisicao: Request): string | undefined {
    const cookies = requisicao.cookies as Record<string, unknown> | undefined
    const valor = cookies?.[COOKIE_REFRESH]
    return typeof valor === 'string' && valor.length > 0 ? valor : undefined
  }

  /** Defesa extra contra CSRF: se o navegador enviou Origin, ele precisa ser o host da própria API. */
  private conferirOrigem(requisicao: Request): void {
    const origem = requisicao.get('origin')
    if (!origem) return
    const hostOrigem = this.hostDe(origem)
    if (hostOrigem !== requisicao.host) {
      throw new ErroApi(HttpStatus.FORBIDDEN, 'SEM_PERMISSAO', 'Origem não permitida')
    }
  }

  private hostDe(origem: string): string | null {
    try {
      return new URL(origem).host
    } catch {
      return null
    }
  }
}
