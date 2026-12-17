import { z } from 'zod'

/** Da melhor para a pior. A ordem é contrato: o Postgres compara enum por ela. */
export const CONDICOES = ['NOVA', 'SEMINOVA', 'USADA', 'DESGASTADA', 'INSERVIVEL'] as const
export const condicaoSchema = z.enum(CONDICOES)
export type Condicao = z.infer<typeof condicaoSchema>

export const ROTULO_CONDICAO: Record<Condicao, string> = {
  NOVA: 'Nova',
  SEMINOVA: 'Seminova',
  USADA: 'Usada',
  DESGASTADA: 'Desgastada',
  INSERVIVEL: 'Inservível',
}

/** Condições aceitas como mínimo: inservível nunca é apta. */
export const CONDICOES_MINIMAS = ['NOVA', 'SEMINOVA', 'USADA', 'DESGASTADA'] as const
export const condicaoMinimaSchema = z.enum(CONDICOES_MINIMAS, {
  error: 'Escolha uma condição mínima válida',
})
export type CondicaoMinima = z.infer<typeof condicaoMinimaSchema>
export const CONDICAO_MINIMA_PADRAO: CondicaoMinima = 'USADA'

export const RASTREIOS = ['UNITARIO', 'QUANTIDADE'] as const
export const rastreioSchema = z.enum(RASTREIOS, { error: 'Escolha o tipo de rastreio' })
export type Rastreio = z.infer<typeof rastreioSchema>

export const ROTULO_RASTREIO: Record<Rastreio, string> = {
  UNITARIO: 'Unitário',
  QUANTIDADE: 'Por quantidade',
}

export const DESCRICAO_RASTREIO: Record<Rastreio, string> = {
  UNITARIO:
    'Cada peça tem etiqueta, condição, local e histórico próprios. Para becas, capelos e pelerines.',
  QUANTIDADE:
    'Saldo por variante, condição e local, sem etiqueta. Para borlas, faixas e itens baratos.',
}

export const REGRAS_COR = ['FIXA', 'POR_TURMA'] as const
export const regraCorSchema = z.enum(REGRAS_COR, { error: 'Escolha a regra de cor' })
export type RegraCor = z.infer<typeof regraCorSchema>

export const ROTULO_REGRA_COR: Record<RegraCor, string> = {
  FIXA: 'Fixa',
  POR_TURMA: 'Por turma',
}

export const DESCRICAO_REGRA_COR: Record<RegraCor, string> = {
  FIXA: 'A cor é a do kit e não varia de uma turma para outra.',
  POR_TURMA: 'A cor é escolhida para cada turma.',
}
