import type { CodigoErro, DetalheErro } from '@becas/shared'

export class ErroApi extends Error {
  readonly status: number
  readonly code: CodigoErro | null
  readonly details: DetalheErro[]

  constructor(
    status: number,
    message: string,
    code: CodigoErro | null = null,
    details: DetalheErro[] = [],
  ) {
    super(message)
    this.name = 'ErroApi'
    this.status = status
    this.code = code
    this.details = details
  }
}

const MENSAGEM_PADRAO = 'Não foi possível concluir a operação. Tente de novo.'

export function mensagemDeErro(erro: unknown, padrao: string = MENSAGEM_PADRAO): string {
  if (erro instanceof ErroApi)
    return erro.status === 0 ? 'Sem conexão com o servidor.' : erro.message
  return padrao
}

export function isNaoEncontrado(erro: unknown): boolean {
  return erro instanceof ErroApi && erro.status === 404
}
