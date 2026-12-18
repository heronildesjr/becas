import { ErroApi } from '@/lib/http-error'

/** Campos do formulário de movimento que recebem o erro do servidor. */
export const CAMPOS_DO_MOVIMENTO = [
  'localParaId',
  'destino',
  'condicaoPara',
  'motivo',
  'motivoBaixa',
] as const
export type CampoDoMovimento = (typeof CAMPOS_DO_MOVIMENTO)[number]

export interface ErrosClassificados {
  /** Mensagem por campo do formulário (a primeira de cada). */
  campos: Partial<Record<CampoDoMovimento, string>>
  /** Peças do corpo que a operação recusou: posição na lista de unidades e a mensagem. */
  unidades: { indice: number; mensagem: string }[]
  /** Baldes de saldo recusados (`saldos.N`, `saldos.N.qtd`, `saldos.N.localDeId`). */
  saldos: { indice: number; mensagem: string }[]
  /** Foto recusada: posição em `fotoIds` e a mensagem. */
  fotos: { indice: number; mensagem: string }[]
  /** O que não cabe em nenhum lugar acima. */
  gerais: string[]
}

function vazio(): ErrosClassificados {
  return { campos: {}, unidades: [], saldos: [], fotos: [], gerais: [] }
}

const ehCampo = (path: string): path is CampoDoMovimento =>
  CAMPOS_DO_MOVIMENTO.some((campo) => campo === path)

/**
 * Distribui os `details` do servidor: campos do formulário, peças (`unidades.N`), saldos
 * (`saldos.N...`), fotos (`fotoIds.N`) e o resto. Erro que não é da API devolve tudo vazio.
 */
export function classificarErrosDoMovimento(e: unknown): ErrosClassificados {
  const resultado = vazio()
  if (!(e instanceof ErroApi)) return resultado
  for (const { path, message } of e.details) {
    const alvo = /^(unidades|saldos|fotoIds)\.(\d+)(?:\.|$)/.exec(path)
    if (alvo !== null) {
      const indice = Number(alvo[2])
      if (alvo[1] === 'unidades') resultado.unidades.push({ indice, mensagem: message })
      else if (alvo[1] === 'saldos') resultado.saldos.push({ indice, mensagem: message })
      else resultado.fotos.push({ indice, mensagem: message })
    } else if (ehCampo(path)) {
      resultado.campos[path] ??= message
    } else {
      resultado.gerais.push(message)
    }
  }
  return resultado
}

/** Há algo a mostrar no diálogo além do que o servidor disse em `message`? */
export function temErrosDetalhados(erros: ErrosClassificados): boolean {
  return (
    Object.keys(erros.campos).length > 0 ||
    erros.unidades.length > 0 ||
    erros.saldos.length > 0 ||
    erros.fotos.length > 0 ||
    erros.gerais.length > 0
  )
}
