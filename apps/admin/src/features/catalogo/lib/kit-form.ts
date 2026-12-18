import { z } from 'zod'
import {
  condicaoAtende,
  condicaoMinimaSchema,
  criarKitSchema,
  problemasDosItensDoKit,
  regraCorSchema,
  type CriarKitInput,
  type Kit,
} from '@becas/shared'

/** Valores do formulário para "nenhum": o Select do Radix não aceita valor vazio. */
export const QUALQUER_MODELO = 'qualquer'
export const CONDICAO_PADRAO = 'padrao'

const MAXIMO_NOME = 80

const itemFormSchema = z.object({
  tipoPecaId: z.string().min(1, { error: 'Escolha o tipo de peça' }),
  modeloId: z.string(),
  qtd: z
    .number({ error: 'Informe a quantidade' })
    .int({ error: 'Use um número inteiro' })
    .min(1, { error: 'A quantidade mínima é 1' })
    .max(20, { error: 'A quantidade máxima é 20' }),
  obrigatorio: z.boolean(),
  regraCor: regraCorSchema,
  /** Cor fixa do item (D-097); vazio aceita qualquer cor. Sem campo na tela ainda: só preserva. */
  corFixa: z.string(),
  condicaoMin: z.union([z.literal(CONDICAO_PADRAO), condicaoMinimaSchema]),
})

/** Schema do formulário do kit; nome e descrição reaproveitam as regras do shared. */
export const kitFormSchema = z
  .object({
    nome: criarKitSchema.shape.nome,
    descricao: criarKitSchema.shape.descricao,
    itens: z
      .array(itemFormSchema)
      .min(1, { error: 'Adicione pelo menos um item' })
      .max(20, { error: 'No máximo 20 itens por kit' }),
  })
  .superRefine((dados, ctx) => {
    // Item sem tipo escolhido já tem o próprio erro: não entra na checagem de repetição.
    const itens = dados.itens.map((item, i) => ({
      tipoPecaId: item.tipoPecaId === '' ? `sem-tipo-${i}` : item.tipoPecaId,
      modeloId: item.modeloId === QUALQUER_MODELO ? null : item.modeloId,
      obrigatorio: item.obrigatorio,
    }))
    for (const erro of problemasDosItensDoKit(itens)) {
      ctx.addIssue({
        code: 'custom',
        message: erro.message,
        path: erro.path.split('.').map((p) => (/^\d+$/.test(p) ? Number(p) : p)),
      })
    }
  })

export type KitFormInput = z.input<typeof kitFormSchema>
export type KitFormValues = z.infer<typeof kitFormSchema>
export type ItemFormInput = KitFormInput['itens'][number]

export function itemVazio(): ItemFormInput {
  return {
    tipoPecaId: '',
    modeloId: QUALQUER_MODELO,
    qtd: 1,
    obrigatorio: true,
    regraCor: 'FIXA',
    corFixa: '',
    condicaoMin: CONDICAO_PADRAO,
  }
}

export function kitVazio(): KitFormInput {
  return { nome: '', descricao: '', itens: [] }
}

/** Kit gravado para o formulário. O `id` do item não entra: muda a cada gravação. */
export function kitParaForm(kit: Kit): KitFormInput {
  return {
    nome: kit.nome,
    descricao: kit.descricao ?? '',
    itens: [...kit.itens]
      .sort((a, b) => a.ordem - b.ordem)
      .map((item) => {
        const minima = condicaoMinimaSchema.safeParse(item.condicaoMin)
        // Condição mais frouxa que a do tipo (o tipo endureceu depois): herda a do tipo,
        // senão o kit ficaria impossível de salvar.
        const herdada =
          !minima.success || !condicaoAtende(minima.data, item.tipoPeca.condicaoMinLocacao)
        return {
          tipoPecaId: item.tipoPeca.id,
          modeloId: item.modelo?.id ?? QUALQUER_MODELO,
          qtd: item.qtd,
          obrigatorio: item.obrigatorio,
          regraCor: item.regraCor,
          corFixa: item.corFixa ?? '',
          condicaoMin: herdada ? CONDICAO_PADRAO : minima.data,
        }
      }),
  }
}

/** Cópia para o novo kit: itens sem id e nome "Cópia de X", cortado no limite do nome. */
export function kitParaDuplicar(kit: Kit): KitFormInput {
  const form = kitParaForm(kit)
  return { ...form, nome: `Cópia de ${kit.nome}`.slice(0, MAXIMO_NOME).trimEnd() }
}

/** Valores validados do formulário para o corpo da API (sentinelas viram `null`). */
export function formParaApi(valores: KitFormValues): CriarKitInput {
  return {
    nome: valores.nome,
    descricao: valores.descricao,
    itens: valores.itens.map((item) => ({
      tipoPecaId: item.tipoPecaId,
      modeloId: item.modeloId === QUALQUER_MODELO ? null : item.modeloId,
      qtd: item.qtd,
      obrigatorio: item.obrigatorio,
      regraCor: item.regraCor,
      corFixa: item.regraCor === 'FIXA' && item.corFixa.trim() !== '' ? item.corFixa : null,
      condicaoMin: item.condicaoMin === CONDICAO_PADRAO ? null : item.condicaoMin,
    })),
  }
}
