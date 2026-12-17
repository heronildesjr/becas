import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common'
import { ThrottlerException } from '@nestjs/throttler'
import type { CodigoErro, ErroApi as CorpoErro } from '@becas/shared'
import type { Response } from 'express'
import { ErroApi } from './erro-api'

const CODIGO_POR_STATUS: Record<number, CodigoErro> = {
  400: 'VALIDACAO',
  401: 'NAO_AUTENTICADO',
  403: 'SEM_PERMISSAO',
  404: 'NAO_ENCONTRADO',
  405: 'NAO_ENCONTRADO',
  409: 'CONFLITO',
  413: 'VALIDACAO',
  415: 'VALIDACAO',
  429: 'MUITAS_TENTATIVAS',
}

@Catch()
export class ErroFilter implements ExceptionFilter {
  private readonly logger = new Logger(ErroFilter.name)

  catch(excecao: unknown, host: ArgumentsHost): void {
    const resposta = host.switchToHttp().getResponse<Response>()
    const corpo = this.montarCorpo(excecao)
    resposta.status(corpo.statusCode).json(corpo)
  }

  private montarCorpo(excecao: unknown): CorpoErro {
    if (excecao instanceof ErroApi) {
      return {
        statusCode: excecao.getStatus(),
        code: excecao.codigo,
        message: excecao.message,
        ...(excecao.detalhes ? { details: excecao.detalhes } : {}),
      }
    }
    if (excecao instanceof ThrottlerException) {
      return {
        statusCode: 429,
        code: 'MUITAS_TENTATIVAS',
        message: 'Muitas tentativas. Aguarde um instante e tente de novo.',
      }
    }
    const status = this.statusHttp(excecao)
    if (status !== null && status < 500) {
      return {
        statusCode: status,
        code: CODIGO_POR_STATUS[status] ?? 'VALIDACAO',
        message: this.mensagemPadrao(status),
      }
    }
    if (excecao instanceof HttpException && excecao.getStatus() >= 500) {
      return {
        statusCode: excecao.getStatus(),
        code: 'ERRO_INTERNO',
        message: 'Serviço indisponível',
      }
    }
    this.logger.error(
      excecao instanceof Error ? (excecao.stack ?? excecao.message) : String(excecao),
    )
    return {
      statusCode: 500,
      code: 'ERRO_INTERNO',
      message: 'Erro interno. Tente novamente em instantes.',
    }
  }

  /** Status de HttpException ou de erros no formato http-errors (body-parser). */
  private statusHttp(excecao: unknown): number | null {
    if (excecao instanceof HttpException) return excecao.getStatus()
    if (typeof excecao === 'object' && excecao !== null && 'status' in excecao) {
      const status = (excecao as { status: unknown }).status
      if (typeof status === 'number' && status >= 400 && status < 500) return status
    }
    return null
  }

  private mensagemPadrao(status: number): string {
    switch (status) {
      case 400:
        return 'Requisição inválida'
      case 401:
        return 'Sessão inválida ou expirada'
      case 403:
        return 'Você não tem permissão para esta ação'
      case 404:
        return 'Recurso não encontrado'
      case 405:
        return 'Método não permitido'
      case 409:
        return 'Conflito com o estado atual'
      case 413:
        return 'Corpo da requisição grande demais'
      case 415:
        return 'Tipo de conteúdo não suportado'
      case 429:
        return 'Muitas tentativas. Aguarde um instante e tente de novo.'
      default:
        return 'Requisição inválida'
    }
  }
}
