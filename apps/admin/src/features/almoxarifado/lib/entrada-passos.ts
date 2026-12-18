import { z } from 'zod'
import {
  MAX_ITENS_LOTE,
  MAX_QTD_SALDO_POR_ITEM,
  MAX_UNIDADES_POR_ITEM,
  MAX_UNIDADES_POR_LOTE,
  centavosSchema,
  codigoLegadoSchema,
  condicaoSchema,
  dataDoLoteSchema,
  hojeNoFuso,
  normalizarCodigo,
  rastreioSchema,
  tipoLoteSchema,
  type Condicao,
  type CriarLoteInput,
  type DetalheErro,
  type Rastreio,
  type TipoLote,
} from '@becas/shared'
import { ErroApi } from '@/lib/http-error'

export const PASSOS_ENTRADA = [
  { key: 'lote', label: 'Lote' },
  { key: 'pecas', label: 'Peças' },
  { key: 'conferencia', label: 'Conferência' },
] as const

const PASSO_LOTE = 0
const PASSO_PECAS = 1

/** Campos de cada passo, para validar antes de avançar. */
export const CAMPOS_DO_PASSO: Record<
  number,
  readonly ('tipo' | 'data' | 'fornecedorId' | 'obs' | 'itens')[]
> = {
  [PASSO_LOTE]: ['tipo', 'data', 'fornecedorId', 'obs'],
  [PASSO_PECAS]: ['itens'],
}

/** Códigos de etiqueta digitados ou lidos: um por linha (vírgula e ponto e vírgula também separam). */
export function separarCodigos(texto: string): string[] {
  return texto
    .split(/[\r\n,;]+/)
    .map(normalizarCodigo)
    .filter((codigo) => codigo !== '')
}

export function maximoDeQtd(rastreio: Rastreio | ''): number {
  return rastreio === 'UNITARIO' ? MAX_UNIDADES_POR_ITEM : MAX_QTD_SALDO_POR_ITEM
}

/** Só o acervo legado de peça por unidade aceita códigos que já estão nas etiquetas. */
export function aceitaCodigos(tipo: TipoLote, rastreio: Rastreio | ''): boolean {
  return tipo === 'LEGADO' && rastreio === 'UNITARIO'
}

const itemSchema = z
  .object({
    varianteId: z.string().min(1, { error: 'Escolha a variante' }),
    /** Só para mostrar: o rótulo que a busca devolveu (duplicar e conferir não consultam de novo). */
    varianteRotulo: z.string(),
    /** O controle que a tela mostrou ao escolher a variante; vai ao servidor como `rastreioEsperado`. */
    rastreio: z.union([rastreioSchema, z.literal('')]),
    condicao: z.union([condicaoSchema, z.literal('')]),
    localId: z.string().min(1, { error: 'Escolha o local' }),
    qtd: z
      .number({ error: 'Informe a quantidade' })
      .int({ error: 'A quantidade deve ser um número inteiro' })
      .min(1, { error: 'A quantidade mínima é 1' }),
    custoUnit: centavosSchema.nullable(),
    usaCodigos: z.boolean(),
    codigosTexto: z.string(),
  })
  .superRefine((item, ctx) => {
    if (item.rastreio === '' && item.varianteId !== '') {
      ctx.addIssue({ code: 'custom', message: 'Escolha a variante de novo', path: ['varianteId'] })
    }
    if (item.condicao === '') {
      ctx.addIssue({ code: 'custom', message: 'Informe a condição', path: ['condicao'] })
    }
    const maximo = maximoDeQtd(item.rastreio)
    if (item.qtd > maximo) {
      ctx.addIssue({
        code: 'custom',
        message: `A quantidade máxima por item é ${maximo}`,
        path: ['qtd'],
      })
    }
  })

export const entradaFormSchema = z
  .object({
    tipo: tipoLoteSchema,
    data: dataDoLoteSchema,
    fornecedorId: z.string(),
    /** Só para mostrar na conferência. */
    fornecedorRotulo: z.string(),
    obs: z.string().max(500, { error: 'A observação deve ter no máximo 500 caracteres' }),
    itens: z
      .array(itemSchema)
      .min(1, { error: 'Adicione pelo menos uma peça' })
      .max(MAX_ITENS_LOTE, { error: `No máximo ${MAX_ITENS_LOTE} itens por entrada` }),
  })
  .superRefine((lote, ctx) => {
    if (lote.tipo === 'LEGADO' && lote.fornecedorId !== '') {
      ctx.addIssue({
        code: 'custom',
        message: 'Entrada de acervo não tem fornecedor',
        path: ['fornecedorId'],
      })
    }
    const vistos = new Set<string>()
    lote.itens.forEach((item, i) => {
      if (!item.usaCodigos || !aceitaCodigos(lote.tipo, item.rastreio)) return
      const codigos = separarCodigos(item.codigosTexto)
      const proprios = new Set<string>()
      for (const codigo of codigos) {
        const valido = codigoLegadoSchema.safeParse(codigo)
        if (!valido.success) {
          ctx.addIssue({
            code: 'custom',
            message: `Código ${codigo}: ${valido.error.issues[0]?.message ?? 'inválido'}`,
            path: ['itens', i, 'codigosTexto'],
          })
          return
        }
        if (proprios.has(codigo) || vistos.has(codigo)) {
          ctx.addIssue({
            code: 'custom',
            message: `Código ${codigo} repetido neste lote`,
            path: ['itens', i, 'codigosTexto'],
          })
          return
        }
        proprios.add(codigo)
      }
      for (const codigo of proprios) vistos.add(codigo)
      if (codigos.length !== item.qtd) {
        ctx.addIssue({
          code: 'custom',
          message: `Informe um código para cada peça (${codigos.length} de ${Number.isFinite(item.qtd) ? item.qtd : 0})`,
          path: ['itens', i, 'codigosTexto'],
        })
      }
    })
    const unidades = resumirEntrada(lote.itens).unidades
    if (unidades > MAX_UNIDADES_POR_LOTE) {
      ctx.addIssue({
        code: 'custom',
        message: `No máximo ${MAX_UNIDADES_POR_LOTE} unidades por lote (agora são ${unidades}). Divida em duas entradas.`,
        path: ['itens'],
      })
    }
  })

export type EntradaForm = z.infer<typeof entradaFormSchema>
export type ItemEntradaForm = EntradaForm['itens'][number]

/** Compra sugere Nova; acervo legado exige a condição avaliada, sem padrão (RC-02). */
export function condicaoInicial(tipo: TipoLote): Condicao | '' {
  return tipo === 'COMPRA' ? 'NOVA' : ''
}

export function itemVazio(tipo: TipoLote): ItemEntradaForm {
  return {
    varianteId: '',
    varianteRotulo: '',
    rastreio: '',
    condicao: condicaoInicial(tipo),
    localId: '',
    qtd: 1,
    custoUnit: null,
    usaCodigos: false,
    codigosTexto: '',
  }
}

export function entradaVazia(agora: Date = new Date()): EntradaForm {
  return {
    tipo: 'COMPRA',
    data: hojeNoFuso(agora),
    fornecedorId: '',
    fornecedorRotulo: '',
    obs: '',
    itens: [itemVazio('COMPRA')],
  }
}

/** O item copiado fica com a mesma variante, condição, local e custo; a lista de códigos não passa. */
export function duplicarItem(item: ItemEntradaForm): ItemEntradaForm {
  return { ...item, usaCodigos: false, codigosTexto: '' }
}

/**
 * Trocar o tipo de entrada muda o que os itens aceitam: em compra, os códigos saem (a etiqueta é
 * sempre gerada) e a condição vazia vira Nova; em legado, o fornecedor sai e a condição volta a
 * ser escolhida item a item (o padrão da compra não vale para peça que a casa já tinha).
 */
export function aplicarTipo(
  form: EntradaForm,
  tipo: TipoLote,
  /** Tipo que valia antes da troca; o formulário pode já trazer o novo (o rádio grava antes). */
  anterior: TipoLote = form.tipo,
): EntradaForm {
  if (tipo === anterior) return form
  if (tipo === 'COMPRA') {
    return {
      ...form,
      tipo,
      itens: form.itens.map((item) => ({
        ...item,
        usaCodigos: false,
        codigosTexto: '',
        condicao: item.condicao === '' ? 'NOVA' : item.condicao,
      })),
    }
  }
  return {
    ...form,
    tipo,
    fornecedorId: '',
    fornecedorRotulo: '',
    itens: form.itens.map((item) => ({ ...item, condicao: '' })),
  }
}

const ROTULO_CAMPO_ITEM: Record<string, string> = {
  varianteId: 'variante',
  condicao: 'condição',
  localId: 'local',
  qtd: 'quantidade',
  custoUnit: 'custo',
  codigosTexto: 'códigos',
}

/** Resumo dos erros por peça: "Peça 2: condição, local". Só entram as peças com problema. */
export function resumirErrosDosItens(erros: unknown): string[] {
  if (!Array.isArray(erros)) return []
  const linhas: string[] = []
  erros.forEach((erro: unknown, i) => {
    if (typeof erro !== 'object' || erro === null) return
    const campos = Object.keys(erro)
      .map((c) => ROTULO_CAMPO_ITEM[c])
      .filter((r): r is string => r !== undefined)
    if (campos.length > 0) linhas.push(`Peça ${i + 1}: ${campos.join(', ')}`)
  })
  return linhas
}

/** Valor do campo de dinheiro: nulo, número ou `NaN` (texto que não é valor). */
function valorNumerico(valor: number | null): number {
  return valor !== null && Number.isFinite(valor) ? valor : 0
}

export interface ResumoEntrada {
  itens: number
  /** Unidades com etiqueta que serão criadas (peças de tipo unitário). */
  unidades: number
  /** Peças que entram em saldo (tipo por quantidade). */
  pecasEmSaldo: number
  /** Soma de quantidade vezes custo unitário dos itens com custo; nulo se nenhum tem. */
  custoTotal: number | null
  itensSemCusto: number
}

export function resumirEntrada(
  itens: readonly Pick<ItemEntradaForm, 'rastreio' | 'qtd' | 'custoUnit'>[],
): ResumoEntrada {
  let unidades = 0
  let pecasEmSaldo = 0
  let custo = 0
  let comCusto = 0
  for (const item of itens) {
    const qtd = valorNumerico(item.qtd)
    if (item.rastreio === 'UNITARIO') unidades += qtd
    else if (item.rastreio === 'QUANTIDADE') pecasEmSaldo += qtd
    if (item.custoUnit !== null && Number.isFinite(item.custoUnit)) {
      custo += qtd * item.custoUnit
      comCusto += 1
    }
  }
  return {
    itens: itens.length,
    unidades,
    pecasEmSaldo,
    custoTotal: comCusto === 0 ? null : custo,
    itensSemCusto: itens.length - comCusto,
  }
}

/** "3 de 5 códigos": quantos foram informados para a quantidade do item. */
export function contagemDeCodigos(item: Pick<ItemEntradaForm, 'codigosTexto' | 'qtd'>): {
  informados: number
  esperados: number
} {
  return {
    informados: separarCodigos(item.codigosTexto).length,
    esperados: valorNumerico(item.qtd),
  }
}

/** Corpo do `POST /lotes`. Corrigir uma baixa fica de fora desta tela: sempre `null`. */
export function paraCriarLote(form: EntradaForm): CriarLoteInput {
  const itens: CriarLoteInput['itens'] = []
  for (const item of form.itens) {
    if (item.rastreio === '' || item.condicao === '' || !Number.isFinite(item.qtd)) continue
    const comCodigos = item.usaCodigos && aceitaCodigos(form.tipo, item.rastreio)
    itens.push({
      varianteId: item.varianteId,
      rastreioEsperado: item.rastreio,
      condicao: item.condicao,
      localId: item.localId,
      qtd: item.qtd,
      custoUnit: item.custoUnit !== null && Number.isFinite(item.custoUnit) ? item.custoUnit : null,
      codigos: comCodigos ? separarCodigos(item.codigosTexto) : null,
      corrigeBaixaId: null,
    })
  }
  const obs = form.obs.trim()
  return {
    tipo: form.tipo,
    data: form.data,
    fornecedorId: form.tipo === 'COMPRA' && form.fornecedorId !== '' ? form.fornecedorId : null,
    obs: obs === '' ? null : obs,
    itens,
  }
}

/** Passo em que o caminho do erro aparece: o lote (0) ou as peças (1). Caminho alheio, `null`. */
export function passoDoErro(path: string): number | null {
  if (path === 'itens' || path.startsWith('itens.')) return PASSO_PECAS
  if (['tipo', 'data', 'fornecedorId', 'obs'].includes(path)) return PASSO_LOTE
  return null
}

/** O primeiro passo com erro entre os detalhes do servidor, ou `null` se nenhum cai num passo. */
export function primeiroPassoComErro(detalhes: readonly DetalheErro[]): number | null {
  const passos = detalhes.map((d) => passoDoErro(d.path)).filter((p): p is number => p !== null)
  return passos.length === 0 ? null : Math.min(...passos)
}

/**
 * Leva o caminho do servidor ao campo que existe na tela. Os códigos são um campo de texto só
 * (`itens.2.codigos.1` vira `itens.2.codigosTexto`) e a baixa corrigida não é escolhida aqui.
 */
export function erroDeEntradaParaForm(e: unknown): unknown {
  if (!(e instanceof ErroApi)) return e
  const detalhes = e.details.map((d) => {
    const casou = /^itens\.(\d+)\.(codigos|corrigeBaixaId)(\.\d+)?$/.exec(d.path)
    if (casou === null) return d
    const campo = casou[2] === 'codigos' ? 'codigosTexto' : 'varianteId'
    return { ...d, path: `itens.${casou[1] ?? ''}.${campo}` }
  })
  const unicos = detalhes.filter(
    (d, i) => detalhes.findIndex((o) => o.path === d.path && o.message === d.message) === i,
  )
  return new ErroApi(e.status, e.message, e.code, unicos)
}
