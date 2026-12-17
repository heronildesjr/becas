import { HttpException, HttpStatus } from '@nestjs/common'
import type { CodigoErro, DetalheErro } from '@becas/shared'

export class ErroApi extends HttpException {
  constructor(
    status: HttpStatus,
    readonly codigo: CodigoErro,
    mensagem: string,
    readonly detalhes?: DetalheErro[],
  ) {
    super(mensagem, status)
  }
}

export const naoAutenticado = (mensagem = 'Sessão inválida ou expirada') =>
  new ErroApi(HttpStatus.UNAUTHORIZED, 'NAO_AUTENTICADO', mensagem)

export const semPermissao = (mensagem = 'Você não tem permissão para esta ação') =>
  new ErroApi(HttpStatus.FORBIDDEN, 'SEM_PERMISSAO', mensagem)

export const naoEncontrado = (mensagem = 'Registro não encontrado') =>
  new ErroApi(HttpStatus.NOT_FOUND, 'NAO_ENCONTRADO', mensagem)

export const conflito = (mensagem: string, detalhes?: DetalheErro[]) =>
  new ErroApi(HttpStatus.CONFLICT, 'CONFLITO', mensagem, detalhes)

export const validacao = (mensagem: string, detalhes?: DetalheErro[]) =>
  new ErroApi(HttpStatus.BAD_REQUEST, 'VALIDACAO', mensagem, detalhes)
