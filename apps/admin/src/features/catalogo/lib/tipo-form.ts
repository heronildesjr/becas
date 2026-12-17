import { z } from 'zod'
import {
  HIGIENIZACAO_DIAS_PADRAO,
  LIMIARES_PADRAO,
  PREP_DIAS_PADRAO,
  criarTipoPecaSchema,
  regrasTipoPeca,
  type CriarTipoPecaInput,
  type TipoPeca,
} from '@becas/shared'
import { formatarLimiares, lerLimiares } from './limiares'

const campos = criarTipoPecaSchema.shape

/**
 * Formulário do tipo de peça: igual ao schema da API, mas os limiares são um texto
 * ("10, 25") convertido na ida. As regras entre rastreio e limiares são as do shared.
 */
export const tipoFormSchema = z
  .object({
    nome: campos.nome,
    rastreio: campos.rastreio,
    gradeId: campos.gradeId,
    condicaoMinLocacao: campos.condicaoMinLocacao,
    limiaresTexto: z.string(),
    prepDias: campos.prepDias,
    higienizacaoDias: campos.higienizacaoDias,
  })
  .superRefine((dados, ctx) => {
    const lidos = lerLimiares(dados.limiaresTexto)
    if (!lidos.ok) {
      ctx.addIssue({ code: 'custom', message: lidos.erro, path: ['limiaresTexto'] })
      return
    }
    const formato = campos.limiaresReavaliacao.safeParse(lidos.valores)
    if (!formato.success) {
      for (const problema of formato.error.issues) {
        ctx.addIssue({ code: 'custom', message: problema.message, path: ['limiaresTexto'] })
      }
      return
    }
    for (const erro of regrasTipoPeca({
      rastreio: dados.rastreio,
      limiaresReavaliacao: lidos.valores,
    })) {
      ctx.addIssue({ code: 'custom', message: erro.message, path: ['limiaresTexto'] })
    }
  })

export type TipoFormValues = z.infer<typeof tipoFormSchema>

export function valoresIniciaisDoTipo(
  tipo: TipoPeca | null,
  padroes: { gradeId: string },
): TipoFormValues {
  if (!tipo) {
    return {
      nome: '',
      rastreio: 'UNITARIO',
      gradeId: padroes.gradeId,
      condicaoMinLocacao: 'USADA',
      limiaresTexto: formatarLimiares(LIMIARES_PADRAO),
      prepDias: PREP_DIAS_PADRAO,
      higienizacaoDias: HIGIENIZACAO_DIAS_PADRAO,
    }
  }
  return {
    nome: tipo.nome,
    rastreio: tipo.rastreio,
    gradeId: tipo.gradeId,
    condicaoMinLocacao: tipo.condicaoMinLocacao,
    limiaresTexto: formatarLimiares(tipo.limiaresReavaliacao),
    prepDias: tipo.prepDias,
    higienizacaoDias: tipo.higienizacaoDias,
  }
}

/** Valores do formulário já validados viram o corpo da API. */
export function tipoFormParaApi(valores: TipoFormValues): CriarTipoPecaInput {
  const lidos = lerLimiares(valores.limiaresTexto)
  return {
    nome: valores.nome,
    rastreio: valores.rastreio,
    gradeId: valores.gradeId,
    condicaoMinLocacao: valores.condicaoMinLocacao,
    limiaresReavaliacao: lidos.ok && valores.rastreio === 'UNITARIO' ? lidos.valores : [],
    prepDias: valores.prepDias,
    higienizacaoDias: valores.higienizacaoDias,
  }
}
